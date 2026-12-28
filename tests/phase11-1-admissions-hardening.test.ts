import assert from "node:assert/strict";
import test from "node:test";
import {
  buildAdmissionDocumentStorageKey,
  createSignedB2UploadUrl,
  verifyB2ObjectExists,
} from "../src/lib/storage/b2-storage";
import {
  GUARDIAN_ONBOARDING_TASKS,
  STUDENT_SELF_COMPLETABLE_TASKS,
  buildDuplicateApplicationKey,
  computeOnboardingProgress,
  hasPathTraversalRisk,
  isValidApplicationTransition,
  validateB2VerifiedMetadata,
  validateDocumentUploadPolicy,
} from "../src/lib/admissions/lifecycle-engine";
import {
  GENERIC_STATUS_NOT_FOUND_MESSAGE,
  checkPublicRateLimit,
  hashSecurityIdentifier,
  resetPublicRateLimitStore,
  verifyOptionalCaptchaToken,
} from "../src/lib/admissions/public-security";
import {
  convertAdmissionToEnrollmentSchema,
  studentOnboardingSelfActionSchema,
  updateOnboardingTaskSchema,
} from "../src/lib/db/admissions-lifecycle-models";

function withMockB2Env<T>(fn: () => T): T {
  const prev = {
    B2_BUCKET_NAME: process.env.B2_BUCKET_NAME,
    B2_BUCKET_ID: process.env.B2_BUCKET_ID,
    B2_REGION: process.env.B2_REGION,
    B2_ENDPOINT: process.env.B2_ENDPOINT,
    B2_KEY_ID: process.env.B2_KEY_ID,
    B2_APPLICATION_KEY: process.env.B2_APPLICATION_KEY,
  };
  process.env.B2_BUCKET_NAME = "renaceracademy-test";
  process.env.B2_BUCKET_ID = "bucket123";
  process.env.B2_REGION = "us-east-005";
  process.env.B2_ENDPOINT = "https://s3.us-east-005.backblazeb2.com";
  process.env.B2_KEY_ID = "testKeyId001";
  process.env.B2_APPLICATION_KEY = "testSecretAppKeyShouldNeverLeak";

  try {
    return fn();
  } finally {
    for (const [k, v] of Object.entries(prev)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
}

test("Phase 11.1 — Secure B2 upload policy, MIME/extension validation, size caps & path traversal", () => {
  // All 9 supported document/media types pass with matching extensions
  const validCases = [
    ["id-card.pdf", "application/pdf", 500_000],
    ["photo.jpg", "image/jpeg", 2_000_000],
    ["scan.png", "image/png", 1_000_000],
    ["portrait.webp", "image/webp", 1_500_000],
    ["audition.mp3", "audio/mpeg", 12_000_000],
    ["vocal.wav", "audio/wav", 20_000_000],
    ["piano.m4a", "audio/mp4", 15_000_000],
    ["recital.mp4", "video/mp4", 24_000_000],
    ["clip.webm", "video/webm", 18_000_000],
  ] as const;

  for (const [fileName, mimeType, fileSizeBytes] of validCases) {
    const res = validateDocumentUploadPolicy({ fileName, mimeType, fileSizeBytes });
    assert.equal(res.valid, true, `Expected ${fileName} (${mimeType}) to be valid`);
  }

  // Extension/MIME mismatch rejected
  const mismatch = validateDocumentUploadPolicy({
    fileName: "malware.exe",
    mimeType: "application/pdf",
    fileSizeBytes: 1024,
  });
  assert.equal(mismatch.valid, false);

  // Path traversal rejected
  assert.equal(hasPathTraversalRisk("../secret/id.pdf"), true);
  assert.equal(hasPathTraversalRisk("nested/path.pdf"), true);
  const traversal = validateDocumentUploadPolicy({
    fileName: "../../etc/passwd.pdf",
    mimeType: "application/pdf",
    fileSizeBytes: 1024,
  });
  assert.equal(traversal.valid, false);

  // File size caps enforced (10MB docs, 25MB media)
  assert.equal(
    validateDocumentUploadPolicy({
      fileName: "large.pdf",
      mimeType: "application/pdf",
      fileSizeBytes: 11 * 1024 * 1024,
    }).valid,
    false
  );
  assert.equal(
    validateDocumentUploadPolicy({
      fileName: "huge.mp4",
      mimeType: "video/mp4",
      fileSizeBytes: 26 * 1024 * 1024,
    }).valid,
    false
  );
});

test("Phase 11.1 — Safe unique B2 storage keys, signed PUT URL & credential isolation", () => {
  const key1 = buildAdmissionDocumentStorageKey({
    applicationId: "app_123",
    documentId: "doc_1",
    safeFileName: "guardian-consent.pdf",
  });
  const key2 = buildAdmissionDocumentStorageKey({
    applicationId: "app_123",
    documentId: "doc_2",
    safeFileName: "guardian-consent.pdf",
  });
  assert.notEqual(key1, key2, "Replacement uploads must never overwrite prior storage keys");
  assert.equal(key1.startsWith("admissions/app_123/doc_1/"), true);
  assert.equal(key1.includes(".."), false);

  withMockB2Env(() => {
    const signed = createSignedB2UploadUrl({
      storageKey: key1,
      contentType: "application/pdf",
      expiresInSeconds: 300,
    });
    assert.equal(signed.configured, true);
    assert.equal(signed.method, "PUT");
    assert.ok(signed.url?.includes("X-Amz-Algorithm=AWS4-HMAC-SHA256"));
    assert.ok(signed.url?.includes("X-Amz-SignedHeaders=content-type%3Bhost"));
    assert.equal(
      signed.url?.includes("testSecretAppKeyShouldNeverLeak"),
      false,
      "B2 applicationKey must never appear in signed URL"
    );
  });
});

test("Phase 11.1 — B2 HEAD upload completion verification (200 OK, 404 missing, size/MIME violation)", async () => {
  await withMockB2Env(async () => {
    // 200 OK verified
    const okRes = await verifyB2ObjectExists({
      storageKey: "admissions/app1/doc1/abc-id.pdf",
      fetchImpl: (async () =>
        new Response(null, {
          status: 200,
          headers: {
            "content-length": "42000",
            "content-type": "application/pdf",
            etag: '"etag-abc-123"',
          },
        })) as typeof fetch,
    });
    assert.equal(okRes.exists, true);
    assert.equal(okRes.contentLength, 42000);
    assert.equal(okRes.etag, "etag-abc-123");

    const metaOk = validateB2VerifiedMetadata({
      declaredMimeType: "application/pdf",
      declaredSizeBytes: 42000,
      actualContentLength: okRes.contentLength,
      actualContentType: okRes.contentType,
    });
    assert.equal(metaOk.valid, true);

    // 404 Not Found rejected
    const missingRes = await verifyB2ObjectExists({
      storageKey: "admissions/app1/doc1/missing.pdf",
      fetchImpl: (async () => new Response(null, { status: 404 })) as typeof fetch,
    });
    assert.equal(missingRes.exists, false);

    // MIME mismatch rejected
    const metaBadMime = validateB2VerifiedMetadata({
      declaredMimeType: "application/pdf",
      declaredSizeBytes: 1000,
      actualContentLength: 1000,
      actualContentType: "text/html",
    });
    assert.equal(metaBadMime.valid, false);

    // Size overflow rejected
    const metaOverflow = validateB2VerifiedMetadata({
      declaredMimeType: "application/pdf",
      declaredSizeBytes: 1000,
      actualContentLength: 15 * 1024 * 1024,
      actualContentType: "application/pdf",
    });
    assert.equal(metaOverflow.valid, false);
  });
});

test("Phase 11.1 — Student/Parent/Admin onboarding boundaries & mandatory admin reason", () => {
  // Student can only self-complete student_profile_completed & initial_orientation_completed
  assert.deepEqual(STUDENT_SELF_COMPLETABLE_TASKS, [
    "student_profile_completed",
    "initial_orientation_completed",
  ]);
  assert.equal(
    studentOnboardingSelfActionSchema.safeParse({
      taskKey: "student_profile_completed",
    }).success,
    true
  );
  assert.equal(
    studentOnboardingSelfActionSchema.safeParse({
      taskKey: "enrollment_confirmed",
    }).success,
    false
  );
  assert.equal(
    studentOnboardingSelfActionSchema.safeParse({
      taskKey: "guardian_verified",
    }).success,
    false
  );

  // Guardian onboarding tasks are scoped
  assert.equal(GUARDIAN_ONBOARDING_TASKS.includes("guardian_verified"), true);
  assert.equal(GUARDIAN_ONBOARDING_TASKS.includes("documents_approved"), true);

  // Admin manual task completion requires explicit reason (min 5 chars)
  assert.equal(
    updateOnboardingTaskSchema.safeParse({
      taskKey: "documents_approved",
      completed: true,
      notes: "",
    }).success,
    false
  );
  assert.equal(
    updateOnboardingTaskSchema.safeParse({
      taskKey: "documents_approved",
      completed: true,
      notes: "Verified signed guardian authorization PDF in B2",
    }).success,
    true
  );

  const progress = computeOnboardingProgress([
    {
      key: "application_accepted",
      label: "Accepted",
      mandatory: true,
      completed: true,
      completedAt: "2026-12-27T00:00:00.000Z",
      completedByUid: "admin_1",
      notes: "Accepted",
    },
    {
      key: "documents_approved",
      label: "Docs",
      mandatory: true,
      completed: false,
      completedAt: null,
      completedByUid: null,
      notes: "",
    },
  ]);
  assert.equal(progress.completionPercentage, 50);
  assert.equal(progress.isComplete, false);
});

test("Phase 11.1 — Public admissions rate limiting, anti-enumeration, CAPTCHA & duplicate conversion", async () => {
  resetPublicRateLimitStore();
  const baseTime = 1_700_000_000_000;

  // Allow 3 requests, block 4th, allow again after window expires
  for (let i = 0; i < 3; i++) {
    const d = checkPublicRateLimit({
      scope: "admissions_apply",
      identifier: "203.0.113.10",
      limit: 3,
      windowMs: 60_000,
      nowMs: baseTime + i * 1000,
    });
    assert.equal(d.allowed, true);
  }
  const blocked = checkPublicRateLimit({
    scope: "admissions_apply",
    identifier: "203.0.113.10",
    limit: 3,
    windowMs: 60_000,
    nowMs: baseTime + 5000,
  });
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSeconds > 0);

  const afterReset = checkPublicRateLimit({
    scope: "admissions_apply",
    identifier: "203.0.113.10",
    limit: 3,
    windowMs: 60_000,
    nowMs: baseTime + 61_000,
  });
  assert.equal(afterReset.allowed, true);

  // Anti-enumeration generic message & PII hashing
  assert.equal(GENERIC_STATUS_NOT_FOUND_MESSAGE.includes("email does not exist"), false);
  assert.equal(hashSecurityIdentifier("203.0.113.10").includes("203.0.113.10"), false);

  // Optional CAPTCHA stays disabled when env vars are unset
  delete process.env.ADMISSIONS_CAPTCHA_PROVIDER;
  delete process.env.ADMISSIONS_CAPTCHA_SECRET_KEY;
  const noCaptcha = await verifyOptionalCaptchaToken({});
  assert.equal(noCaptcha.required, false);
  assert.equal(noCaptcha.verified, true);

  // Duplicate application key & conversion schema invariants (cannot auto-activate)
  assert.equal(
    buildDuplicateApplicationKey("Test@Example.com", "piano"),
    buildDuplicateApplicationKey("test@example.com", "PIANO")
  );
  assert.equal(isValidApplicationTransition("submitted", "accepted"), false);
  assert.equal(isValidApplicationTransition("under_review", "accepted"), true);
  assert.equal(
    convertAdmissionToEnrollmentSchema.safeParse({
      programId: "piano",
      academicLevelId: "beginner",
      academicPeriodId: "2027-spring",
      modality: "in_person",
      initialEnrollmentStatus: "active",
    }).success,
    false,
    "Conversion must never allow direct activation before mandatory requirements"
  );
});
