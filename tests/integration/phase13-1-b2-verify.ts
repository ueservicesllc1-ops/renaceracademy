import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  buildCampusMediaStorageKey,
  createSignedB2DownloadUrl,
  createSignedB2UploadUrl,
  verifyB2ObjectExists,
} from "../../src/lib/storage/b2-storage";

// Load .env.local without printing any secrets
const envPath = path.join(process.cwd(), ".env.local");
if (fs.existsSync(envPath)) {
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m && !process.env[m[1]]) {
      process.env[m[1]] = m[2].replace(/^"|"$/g, "");
    }
  }
}

async function runLiveB2Validation() {
  const storageKey = buildCampusMediaStorageKey({
    scope: "resource_library",
    ownerId: "phase13-1-validation",
    assetId: `check_${Date.now()}`,
    safeFileName: "validation-probe.txt",
  });

  const payload = Buffer.from(
    `Renacer Music Academy Phase 13.1 B2 validation probe (${new Date().toISOString()})`,
    "utf8"
  );

  // 1. Presigned PUT generation
  const putSigned = createSignedB2UploadUrl({
    storageKey,
    contentType: "text/plain",
    expiresInSeconds: 120,
  });
  console.log("1. Presigned PUT configured:", putSigned.configured, "expiresInSeconds:", putSigned.expiresInSeconds);
  assert.equal(putSigned.configured, true);
  assert.ok(putSigned.url);

  // 2. Real PUT upload to Backblaze B2
  const putRes = await fetch(putSigned.url, {
    method: "PUT",
    headers: putSigned.requiredHeaders,
    body: payload,
  });
  console.log("2. Live B2 PUT HTTP status:", putRes.status);
  assert.equal(putRes.ok, true, `Expected B2 PUT 2xx, got ${putRes.status}`);

  // 3. Server-side HEAD verification
  const headRes = await verifyB2ObjectExists({ storageKey });
  console.log("3. Live B2 HEAD verification:", {
    exists: headRes.exists,
    contentLength: headRes.contentLength,
    contentType: headRes.contentType,
    hasEtag: Boolean(headRes.etag),
  });
  assert.equal(headRes.exists, true);
  assert.equal(headRes.contentLength, payload.length);

  // 4. Signed GET playback/download verification
  const getSigned = createSignedB2DownloadUrl({
    storageKey,
    expiresInSeconds: 120,
  });
  assert.equal(getSigned.configured, true);
  assert.ok(getSigned.url);
  const getRes = await fetch(getSigned.url);
  const downloaded = Buffer.from(await getRes.arrayBuffer());
  console.log("4. Live B2 Signed GET HTTP status:", getRes.status, "exactByteMatch:", downloaded.equals(payload));
  assert.equal(getRes.status, 200);
  assert.equal(downloaded.equals(payload), true);

  // 5. Unauthorized / tampered signature rejection
  const tamperedUrl = getSigned.url.replace(/X-Amz-Signature=[a-f0-9]+/, "X-Amz-Signature=0000000000000000000000000000000000000000000000000000000000000000");
  const unauthRes = await fetch(tamperedUrl);
  console.log("5. Tampered signature rejection HTTP status:", unauthRes.status);
  assert.equal(unauthRes.status === 403 || unauthRes.status === 401, true);

  // 6. CORS preflight inspection (simulates browser PUT from deployed origin)
  const corsRes = await fetch(putSigned.url, {
    method: "OPTIONS",
    headers: {
      Origin: "https://renacermusicacademy.com",
      "Access-Control-Request-Method": "PUT",
      "Access-Control-Request-Headers": "content-type",
    },
  });
  console.log("6. Live B2 CORS preflight:", {
    status: corsRes.status,
    allowOrigin: corsRes.headers.get("access-control-allow-origin"),
    allowMethods: corsRes.headers.get("access-control-allow-methods"),
    allowHeaders: corsRes.headers.get("access-control-allow-headers"),
  });

  console.log("LIVE_B2_VALIDATION_COMPLETE");
}

runLiveB2Validation().catch((err) => {
  console.error("LIVE_B2_VALIDATION_ERROR:", err instanceof Error ? err.message : err);
  process.exit(1);
});
