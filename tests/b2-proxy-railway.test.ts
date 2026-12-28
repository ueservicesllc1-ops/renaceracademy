import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import type { UserDocument } from "../src/lib/db/models";
import {
  assertSafeStorageKey,
  buildSafeContentDisposition,
  buildZelleProofStorageKey,
  checkMediaProxyRateLimit,
  parseHttpRangeHeader,
  peekStreamHeaderBytes,
  proxyB2ObjectStream,
  resetMediaProxyRateLimits,
  streamUploadToB2,
  validateProxyUploadPolicy,
  validateUploadMagicBytes,
} from "../src/lib/storage/b2-proxy";
import {
  canUserAccessAdmissionDocument,
  canUserAccessCampusMediaAsset,
  canUserAccessZelleProof,
} from "../src/lib/storage/media-access";

function makeUser(overrides: Partial<UserDocument>): UserDocument {
  return {
    uid: "u-1",
    email: "user@renacer.edu",
    fullName: "Test User",
    phone: null,
    photoURL: null,
    role: "student",
    accountStatus: "active",
    preferredLanguage: "en",
    emailVerified: true,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    lastLoginAt: null,
    ...overrides,
  };
}

function withB2Env<T>(
  envPatch: Record<string, string | undefined>,
  fn: () => Promise<T>
): Promise<T> {
  const prev: Record<string, string | undefined> = {};
  for (const [k, v] of Object.entries(envPatch)) {
    prev[k] = process.env[k];
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  return fn().finally(() => {
    for (const [k, v] of Object.entries(prev)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  });
}

const TEST_B2_ENV = {
  B2_BUCKET_NAME: "renaceracademy",
  B2_BUCKET_ID: "fc124b453236bbaea02b0a1a",
  B2_REGION: "us-east-005",
  B2_ENDPOINT: "https://s3.us-east-005.backblazeb2.com",
  B2_KEY_ID: "test-key-id-never-leak",
  B2_APPLICATION_KEY: "test-app-secret-never-leak",
};

function bytesToStream(chunks: Uint8Array[]): ReadableStream<Uint8Array> {
  let idx = 0;
  return new ReadableStream<Uint8Array>({
    pull(controller) {
      if (idx >= chunks.length) {
        controller.close();
        return;
      }
      controller.enqueue(chunks[idx++]);
    },
  });
}

// =============================================================================
// 1. Authorization & Access Control Tests
// =============================================================================

test("B2 Proxy Auth — rejects unauthorized uploads/downloads and cross-student practical submissions", () => {
  const studentA = makeUser({ uid: "stu-a", role: "student" });
  const studentB = makeUser({ uid: "stu-b", role: "student" });
  const teacherPiano = makeUser({ uid: "tch-piano", role: "teacher" });
  const teacherDrums = makeUser({ uid: "tch-drums", role: "teacher" });
  const admin = makeUser({ uid: "adm-1", role: "academic_director" });

  const submissionAsset = {
    scope: "assignment_submission" as const,
    programId: "piano",
    visibility: "enrolled_students" as const,
    uploadedByUid: "stu-a",
    uploadStatus: "uploaded" as const,
  };

  // Unauthenticated -> 401
  assert.equal(
    canUserAccessCampusMediaAsset({ user: null, asset: submissionAsset }).status,
    401
  );
  // Owner student -> 200
  assert.equal(
    canUserAccessCampusMediaAsset({
      user: studentA,
      asset: submissionAsset,
      enrolledProgramIds: ["piano"],
    }).allowed,
    true
  );
  // Cross-student -> 403
  assert.equal(
    canUserAccessCampusMediaAsset({
      user: studentB,
      asset: submissionAsset,
      enrolledProgramIds: ["piano"],
    }).status,
    403
  );
  // Authorized program teacher -> 200
  assert.equal(
    canUserAccessCampusMediaAsset({
      user: teacherPiano,
      asset: submissionAsset,
      assignedProgramIds: ["piano"],
    }).allowed,
    true
  );
  // Unassigned program teacher -> 403
  assert.equal(
    canUserAccessCampusMediaAsset({
      user: teacherDrums,
      asset: submissionAsset,
      assignedProgramIds: ["drums"],
    }).status,
    403
  );
  // Admin -> 200
  assert.equal(
    canUserAccessCampusMediaAsset({ user: admin, asset: submissionAsset }).allowed,
    true
  );
  // Pending/unverified asset -> 404
  assert.equal(
    canUserAccessCampusMediaAsset({
      user: studentA,
      asset: { ...submissionAsset, uploadStatus: "pending_upload" },
    }).status,
    404
  );
});

test("B2 Proxy Auth — enforces parent guardian verification and blocks cross-student admission document access", () => {
  const studentA = makeUser({ uid: "stu-a", role: "student" });
  const studentB = makeUser({ uid: "stu-b", role: "student" });
  const parent = makeUser({ uid: "par-1", role: "parent" });

  const doc = {
    applicationId: "app-1",
    studentId: "stu-rec-a",
    uploadedByUid: "stu-a",
    uploadStatus: "uploaded" as const,
  };

  // Unauthenticated -> 401
  assert.equal(
    canUserAccessAdmissionDocument({
      user: null,
      document: doc,
      canManageAdmissionsDocs: false,
    }).status,
    401
  );
  // Own student -> 200
  assert.equal(
    canUserAccessAdmissionDocument({
      user: studentA,
      document: doc,
      canManageAdmissionsDocs: false,
      callerStudentRecordId: "stu-rec-a",
    }).allowed,
    true
  );
  // Cross-student -> 403
  assert.equal(
    canUserAccessAdmissionDocument({
      user: studentB,
      document: doc,
      canManageAdmissionsDocs: false,
      callerStudentRecordId: "stu-rec-b",
    }).status,
    403
  );
  // Unverified parent -> 403
  assert.equal(
    canUserAccessAdmissionDocument({
      user: parent,
      document: doc,
      canManageAdmissionsDocs: false,
      isVerifiedGuardian: false,
    }).status,
    403
  );
  // Verified guardian -> 200
  assert.equal(
    canUserAccessAdmissionDocument({
      user: parent,
      document: doc,
      canManageAdmissionsDocs: false,
      isVerifiedGuardian: true,
    }).allowed,
    true
  );
});

test("B2 Proxy Auth — enforces responsible-payer financial restriction on Zelle proofs", () => {
  const studentOwner = makeUser({ uid: "stu-1", role: "student" });
  const studentOther = makeUser({ uid: "stu-2", role: "student" });
  const responsibleParent = makeUser({ uid: "par-payer", role: "parent" });
  const nonPayerParent = makeUser({ uid: "par-other", role: "parent" });
  const financeAdmin = makeUser({ uid: "adm-fin", role: "general_director" });

  const invoice = {
    studentId: "stu-1",
    responsiblePayerUid: "par-payer",
  };

  assert.equal(
    canUserAccessZelleProof({
      user: studentOwner,
      invoice,
      canAccessFinanceAdmin: false,
    }).allowed,
    true
  );
  assert.equal(
    canUserAccessZelleProof({
      user: studentOther,
      invoice,
      canAccessFinanceAdmin: false,
    }).status,
    403
  );
  assert.equal(
    canUserAccessZelleProof({
      user: responsibleParent,
      invoice,
      canAccessFinanceAdmin: false,
    }).allowed,
    true
  );
  assert.equal(
    canUserAccessZelleProof({
      user: nonPayerParent,
      invoice,
      canAccessFinanceAdmin: false,
      isVerifiedResponsiblePayer: false,
    }).status,
    403
  );
  assert.equal(
    canUserAccessZelleProof({
      user: financeAdmin,
      invoice,
      canAccessFinanceAdmin: true,
    }).allowed,
    true
  );
});

// =============================================================================
// 2. Path Traversal, MIME, Magic Bytes, Oversized & Rate Limit Validation
// =============================================================================

test("B2 Proxy Security — blocks path traversal, invalid prefixes, MIME mismatches, spoofed magic bytes, and oversized files", () => {
  assert.throws(() => assertSafeStorageKey("../secret.pdf"));
  assert.throws(() => assertSafeStorageKey("/campus/a/b.mp3"));
  assert.throws(() => assertSafeStorageKey("campus/a\\b.mp3"));
  assert.throws(() => assertSafeStorageKey("unknown-prefix/file.pdf"));
  assert.throws(() => assertSafeStorageKey("campus/foo\0bar.mp3"));
  assert.equal(
    assertSafeStorageKey("campus/course_lesson/c1/a1/abc-demo.mp3"),
    "campus/course_lesson/c1/a1/abc-demo.mp3"
  );

  // Path traversal in filename
  const trav = validateProxyUploadPolicy({
    purpose: "admissions_document",
    fileName: "../../etc/passwd.pdf",
    mimeType: "application/pdf",
    fileSizeBytes: 1024,
  });
  assert.equal(trav.valid, false);

  // Unsupported MIME
  const badMime = validateProxyUploadPolicy({
    purpose: "campus_media",
    fileName: "malware.exe",
    mimeType: "application/x-msdownload",
    fileSizeBytes: 1024,
  });
  assert.equal(badMime.valid, false);

  // Extension/MIME mismatch
  const mismatch = validateProxyUploadPolicy({
    purpose: "zelle_proof",
    fileName: "receipt.png",
    mimeType: "application/pdf",
    fileSizeBytes: 1024,
  });
  assert.equal(mismatch.valid, false);

  // Oversized Zelle proof (> 10 MB)
  const tooLarge = validateProxyUploadPolicy({
    purpose: "zelle_proof",
    fileName: "receipt.pdf",
    mimeType: "application/pdf",
    fileSizeBytes: 15 * 1024 * 1024,
  });
  assert.equal(tooLarge.valid, false);

  // Spoofed PDF magic bytes (HTML disguised as PDF)
  const spoofedPdf = validateUploadMagicBytes(
    "application/pdf",
    new TextEncoder().encode("<html><script>alert(1)</script></html>")
  );
  assert.equal(spoofedPdf.valid, false);

  // Genuine PDF magic bytes
  const realPdf = validateUploadMagicBytes(
    "application/pdf",
    new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37])
  );
  assert.equal(realPdf.valid, true);

  // Safe Content-Disposition strips CRLF & quotes
  const disp = buildSafeContentDisposition("attachment", 'bad"\r\nfile.pdf');
  assert.equal(disp.includes("\r"), false);
  assert.equal(disp.includes("\n"), false);

  // Server-generated Zelle storage key
  const zKey = buildZelleProofStorageKey({
    invoiceId: "inv_100",
    submissionId: "sub_200",
    safeFileName: "Receipt 01.PDF",
    nonce: "abc123",
  });
  assert.equal(zKey, "finance/zelle/inv_100/sub_200/abc123-receipt-01.pdf");
});

test("B2 Proxy Rate Limiter — enforces per-user upload rate limits cleanly", () => {
  resetMediaProxyRateLimits();
  const now = 1_700_000_000_000;
  for (let i = 0; i < 30; i++) {
    assert.equal(
      checkMediaProxyRateLimit({ actorUid: "rate-user", action: "upload", nowMs: now }).allowed,
      true
    );
  }
  const blocked = checkMediaProxyRateLimit({
    actorUid: "rate-user",
    action: "upload",
    nowMs: now,
  });
  assert.equal(blocked.allowed, false);
  assert.ok((blocked.retryAfterSeconds ?? 0) >= 1);
  resetMediaProxyRateLimits();
});

// =============================================================================
// 3. Streaming Single-Part, Multipart, Abort Cleanup & HEAD Verification
// =============================================================================

test("B2 Proxy Upload — single-part streaming upload succeeds and verifies via HEAD", async () => {
  await withB2Env(TEST_B2_ENV, async () => {
    const calls: Array<{ method: string; url: string }> = [];
    const payload = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34]);

    const { headerBytes, replayStream } = await peekStreamHeaderBytes(
      bytesToStream([payload]),
      8
    );
    assert.equal(validateUploadMagicBytes("application/pdf", headerBytes).valid, true);

    const mockFetch: typeof fetch = async (input, init) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      calls.push({ method, url });
      if (method === "PUT") {
        // Consume stream to simulate real network transfer
        if (init?.body instanceof ReadableStream) {
          const reader = init.body.getReader();
          while (!(await reader.read()).done) {}
        }
        return new Response(null, { status: 200, headers: { ETag: '"etag-single"' } });
      }
      if (method === "HEAD") {
        return new Response(null, {
          status: 200,
          headers: {
            "content-length": String(payload.byteLength),
            "content-type": "application/pdf",
            etag: '"etag-single"',
          },
        });
      }
      return new Response(null, { status: 500 });
    };

    const res = await streamUploadToB2({
      storageKey: "admissions/app1/doc1/abc-test.pdf",
      contentType: "application/pdf",
      contentLength: payload.byteLength,
      body: replayStream,
      maxBytes: 10 * 1024 * 1024,
      fetchImpl: mockFetch,
    });

    assert.equal(res.configured, true);
    assert.equal(res.uploaded, true);
    assert.equal(res.multipart, false);
    assert.equal(res.verifiedSizeBytes, payload.byteLength);
    assert.equal(res.etag, "etag-single");
    assert.deepEqual(
      calls.map((c) => c.method),
      ["PUT", "HEAD"]
    );
  });
});

test("B2 Proxy Upload — multipart upload streams chunks and completes with HEAD verification", async () => {
  await withB2Env(TEST_B2_ENV, async () => {
    const ops: string[] = [];
    const chunkA = new Uint8Array(1500).fill(0x41);
    const chunkB = new Uint8Array(1500).fill(0x42);

    const mockFetch: typeof fetch = async (input, init) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      if (method === "POST" && url.includes("uploads=")) {
        ops.push("CREATE_MULTIPART");
        return new Response(
          `<InitiateMultipartUploadResult><UploadId>up-123</UploadId></InitiateMultipartUploadResult>`,
          { status: 200 }
        );
      }
      if (method === "PUT" && url.includes("partNumber=")) {
        const pn = new URL(url).searchParams.get("partNumber");
        ops.push(`PART_${pn}`);
        return new Response(null, { status: 200, headers: { ETag: `"etag-p${pn}"` } });
      }
      if (method === "POST" && url.includes("uploadId=up-123")) {
        ops.push("COMPLETE_MULTIPART");
        return new Response(`<CompleteMultipartUploadResult/>`, { status: 200 });
      }
      if (method === "HEAD") {
        ops.push("HEAD_VERIFY");
        return new Response(null, {
          status: 200,
          headers: {
            "content-length": "3000",
            "content-type": "audio/mpeg",
            etag: '"etag-multi-2"',
          },
        });
      }
      return new Response(null, { status: 500 });
    };

    const res = await streamUploadToB2({
      storageKey: "campus/course_lesson/c1/a1/abc-big.mp3",
      contentType: "audio/mpeg",
      contentLength: 3000,
      body: bytesToStream([chunkA, chunkB]),
      maxBytes: 100_000,
      multipartThresholdBytes: 1000,
      partSizeBytes: 1200,
      fetchImpl: mockFetch,
    });

    assert.equal(res.uploaded, true);
    assert.equal(res.multipart, true);
    assert.equal(res.partsUploaded, 3);
    assert.equal(res.verifiedSizeBytes, 3000);
    assert.deepEqual(ops, [
      "CREATE_MULTIPART",
      "PART_1",
      "PART_2",
      "PART_3",
      "COMPLETE_MULTIPART",
      "HEAD_VERIFY",
    ]);
  });
});

test("B2 Proxy Upload — aborts incomplete multipart upload on part failure and cleans up", async () => {
  await withB2Env(TEST_B2_ENV, async () => {
    const ops: string[] = [];
    const mockFetch: typeof fetch = async (input, init) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      if (method === "POST" && url.includes("uploads=")) {
        ops.push("CREATE");
        return new Response(`<UploadId>up-fail-99</UploadId>`, { status: 200 });
      }
      if (method === "PUT" && url.includes("partNumber=1")) {
        ops.push("PART_1_OK");
        return new Response(null, { status: 200, headers: { ETag: '"e1"' } });
      }
      if (method === "PUT" && url.includes("partNumber=2")) {
        ops.push("PART_2_FAIL");
        return new Response("Internal error", { status: 500 });
      }
      if (method === "DELETE" && url.includes("uploadId=up-fail-99")) {
        ops.push("ABORT_CLEANUP");
        return new Response(null, { status: 204 });
      }
      return new Response(null, { status: 500 });
    };

    const res = await streamUploadToB2({
      storageKey: "campus/course_lesson/c1/a1/abc-fail.mp4",
      contentType: "video/mp4",
      contentLength: 3000,
      body: bytesToStream([new Uint8Array(1500), new Uint8Array(1500)]),
      maxBytes: 100_000,
      multipartThresholdBytes: 1000,
      partSizeBytes: 1200,
      fetchImpl: mockFetch,
    });

    assert.equal(res.uploaded, false);
    assert.ok(ops.includes("ABORT_CLEANUP"), "Must call AbortMultipartUpload on failure");
  });
});

// =============================================================================
// 4. Streaming Download, HTTP Range (206), HEAD, Disconnect & Error Handling
// =============================================================================

test("B2 Proxy Download — supports HTTP Range 206, HEAD, malformed 416, disconnect, missing credentials, B2 errors & zero credential leakage", async () => {
  // Range parser checks
  assert.equal(parseHttpRangeHeader("bytes=0-1023").valid, true);
  assert.equal(parseHttpRangeHeader("bytes=500-").valid, true);
  assert.equal(parseHttpRangeHeader("bytes=-512").valid, true);
  assert.equal(parseHttpRangeHeader("bytes=200-100").valid, false);
  assert.equal(parseHttpRangeHeader("items=0-5").valid, false);

  // Missing B2 credentials -> 503
  await withB2Env(
    { B2_KEY_ID: undefined, B2_APPLICATION_KEY: undefined },
    async () => {
      const res = await proxyB2ObjectStream({
        storageKey: "campus/course_lesson/c1/a1/demo.mp3",
        method: "GET",
        fileName: "demo.mp3",
      });
      assert.equal(res.status, 503);
    }
  );

  await withB2Env(TEST_B2_ENV, async () => {
    const fullBytes = new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);

    // 206 Partial Content Range request
    const rangeRes = await proxyB2ObjectStream({
      storageKey: "campus/course_lesson/c1/a1/demo.mp3",
      method: "GET",
      rangeHeader: "bytes=2-5",
      fileName: "demo.mp3",
      fallbackContentType: "audio/mpeg",
      fetchImpl: async (_url, init) => {
        const hdrs = init?.headers as Record<string, string>;
        assert.equal(hdrs["Range"], "bytes=2-5");
        return new Response(fullBytes.slice(2, 6), {
          status: 206,
          headers: {
            "Content-Type": "audio/mpeg",
            "Content-Range": "bytes 2-5/10",
            "Content-Length": "4",
            ETag: '"audio-etag"',
          },
        });
      },
    });

    assert.equal(rangeRes.status, 206);
    assert.equal(rangeRes.headers.get("accept-ranges"), "bytes");
    assert.equal(rangeRes.headers.get("content-range"), "bytes 2-5/10");
    assert.equal(rangeRes.headers.get("content-length"), "4");
    assert.equal(rangeRes.headers.get("content-type"), "audio/mpeg");
    assert.equal(rangeRes.headers.get("x-content-type-options"), "nosniff");
    // Ensure zero credential leakage in headers
    const allHeaderText = [...rangeRes.headers.entries()]
      .map(([k, v]) => `${k}:${v}`)
      .join("\n");
    assert.equal(allHeaderText.includes("test-app-secret-never-leak"), false);
    assert.equal(allHeaderText.includes("test-key-id-never-leak"), false);
    assert.equal(allHeaderText.includes("X-Amz-Signature"), false);
    const bodyBuf = new Uint8Array(await rangeRes.arrayBuffer());
    assert.deepEqual([...bodyBuf], [2, 3, 4, 5]);

    // Malformed Range -> 416
    const badRange = await proxyB2ObjectStream({
      storageKey: "campus/course_lesson/c1/a1/demo.mp3",
      method: "GET",
      rangeHeader: "bytes=900-100",
      fileName: "demo.mp3",
    });
    assert.equal(badRange.status, 416);

    // HEAD request -> 200 with null body
    const headRes = await proxyB2ObjectStream({
      storageKey: "campus/course_lesson/c1/a1/demo.mp3",
      method: "HEAD",
      fileName: "demo.mp3",
      fetchImpl: async (_url, init) => {
        assert.equal(init?.method, "HEAD");
        return new Response(null, {
          status: 200,
          headers: {
            "Content-Type": "audio/mpeg",
            "Content-Length": "10",
          },
        });
      },
    });
    assert.equal(headRes.status, 200);
    assert.equal(headRes.body, null);
    assert.equal(headRes.headers.get("content-length"), "10");

    // Client disconnect (AbortSignal) -> 499
    const ac = new AbortController();
    ac.abort();
    const abortRes = await proxyB2ObjectStream({
      storageKey: "campus/course_lesson/c1/a1/demo.mp3",
      method: "GET",
      fileName: "demo.mp3",
      signal: ac.signal,
      fetchImpl: async () => {
        throw new Error("The operation was aborted");
      },
    });
    assert.equal(abortRes.status, 499);

    // Upstream B2 500 -> 502 without leaking internal error details
    const errRes = await proxyB2ObjectStream({
      storageKey: "campus/course_lesson/c1/a1/demo.mp3",
      method: "GET",
      fileName: "demo.mp3",
      fetchImpl: async () => new Response("B2 internal secret error", { status: 500 }),
    });
    assert.equal(errRes.status, 502);
    const errBody = await errRes.text();
    assert.equal(errBody.includes("secret"), false);
  });
});

// =============================================================================
// 5. Migration Audit: Same-Origin Proxy Adoption & Zero Direct B2 Browser Calls
// =============================================================================

test("B2 Proxy Migration — client upload widgets and access endpoints route through same-origin /api/media/* proxy", () => {
  const root = process.cwd();
  const campusWidget = fs.readFileSync(
    path.join(root, "src/components/lms/CampusMediaUploadWidget.tsx"),
    "utf8"
  );
  assert.ok(campusWidget.includes("/api/media/campus/upload"));
  assert.equal(campusWidget.includes('method: "PUT"'), false);

  const admissionsWidget = fs.readFileSync(
    path.join(root, "src/components/admissions/DocumentUploadWidget.tsx"),
    "utf8"
  );
  assert.ok(admissionsWidget.includes("/api/media/admissions/upload"));
  assert.equal(admissionsWidget.includes('method: "PUT"'), false);

  const zelleClient = fs.readFileSync(
    path.join(root, "src/components/finance/InvoicePaymentActionClient.tsx"),
    "utf8"
  );
  assert.ok(zelleClient.includes("/api/media/finance/zelle-proof"));

  const signedUrlRoute = fs.readFileSync(
    path.join(root, "src/app/api/campus/media/signed-url/route.ts"),
    "utf8"
  );
  assert.ok(signedUrlRoute.includes("/api/media/campus/"));

  const lessonRoute = fs.readFileSync(
    path.join(root, "src/app/api/student/learning/[courseId]/lessons/[lessonId]/route.ts"),
    "utf8"
  );
  assert.ok(lessonRoute.includes("/api/media/lessons/"));
  assert.equal(lessonRoute.includes("createSignedB2DownloadUrl"), false);

  // Legacy direct-B2 upload routes are safely deprecated (410 Gone) and cannot issue presigned PUT URLs
  const legacyCampusUpload = fs.readFileSync(
    path.join(root, "src/app/api/campus/media/upload/route.ts"),
    "utf8"
  );
  assert.ok(legacyCampusUpload.includes("LEGACY_DIRECT_B2_DEPRECATED"));
  assert.ok(legacyCampusUpload.includes("410"));
  assert.equal(legacyCampusUpload.includes("initiateCampusMediaUpload"), false);

  const legacyAdmissionsUpload = fs.readFileSync(
    path.join(root, "src/app/api/admissions/documents/upload/route.ts"),
    "utf8"
  );
  assert.ok(legacyAdmissionsUpload.includes("LEGACY_DIRECT_B2_DEPRECATED"));
  assert.ok(legacyAdmissionsUpload.includes("410"));
  assert.equal(
    legacyAdmissionsUpload.includes("initiateAdmissionDocumentUpload"),
    false
  );

  // Zero API routes under src/app/api may issue direct B2 presigned GET/PUT URLs
  function walkRoutes(dir: string, acc: string[] = []): string[] {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, e.name);
      if (e.isDirectory()) walkRoutes(full, acc);
      else if (e.name === "route.ts") acc.push(full);
    }
    return acc;
  }
  const allApiRoutes = walkRoutes(path.join(root, "src/app/api"));
  for (const r of allApiRoutes) {
    const content = fs.readFileSync(r, "utf8");
    assert.equal(
      /(createSignedB2UploadUrl|createSignedB2DownloadUrl|getSignedCampusMediaUrl|getSignedAdmissionDocumentUrl)/.test(
        content
      ),
      false,
      `API route must not issue direct B2 signed URLs: ${r}`
    );
  }
});
