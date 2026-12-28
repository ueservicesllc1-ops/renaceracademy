import crypto from "crypto";
import { getServerStorageEnv } from "@/lib/env";
import { verifyB2ObjectExists } from "@/lib/storage/b2-storage";

// =============================================================================
// Constants & Limits
// =============================================================================

export const ALLOWED_STORAGE_PREFIXES = [
  "campus/",
  "admissions/",
  "academic/",
  "finance/zelle/",
  "institutional/",
] as const;

export const DEFAULT_MULTIPART_THRESHOLD_BYTES = 10 * 1024 * 1024; // 10 MB
export const DEFAULT_MULTIPART_PART_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB (S3 minimum part size)

export type MediaUploadPurpose =
  | "admissions_document"
  | "campus_media"
  | "zelle_proof"
  | "academic_resource";

const ZELLE_PROOF_ALLOWED_MIMES: Record<string, string[]> = {
  "application/pdf": [".pdf"],
  "image/jpeg": [".jpg", ".jpeg"],
  "image/png": [".png"],
  "image/webp": [".webp"],
};

const ADMISSIONS_ALLOWED_MIMES: Record<string, string[]> = {
  "application/pdf": [".pdf"],
  "image/jpeg": [".jpg", ".jpeg"],
  "image/png": [".png"],
  "image/webp": [".webp"],
  "audio/mpeg": [".mp3"],
  "audio/wav": [".wav"],
  "audio/x-wav": [".wav"],
  "audio/mp4": [".m4a"],
  "audio/x-m4a": [".m4a"],
  "video/mp4": [".mp4"],
  "video/webm": [".webm"],
};

const CAMPUS_ALLOWED_MIMES: Record<string, string[]> = {
  ...ADMISSIONS_ALLOWED_MIMES,
  "audio/midi": [".mid", ".midi"],
  "audio/x-midi": [".mid", ".midi"],
  "application/vnd.recordare.musicxml+xml": [".musicxml", ".xml"],
  "application/xml": [".musicxml", ".xml"],
  "text/xml": [".musicxml", ".xml"],
};

// =============================================================================
// Security: Path Traversal Guard & Safe Headers
// =============================================================================

/**
 * Validates that a Backblaze B2 object key is strictly within an approved
 * institutional prefix and contains no path traversal or control characters.
 */
export function assertSafeStorageKey(storageKey: string): string {
  const raw = storageKey.trim();
  if (!raw || raw.length > 512) {
    throw new Error("Invalid storage key");
  }
  if (
    raw.startsWith("/") ||
    raw.includes("\\") ||
    raw.includes("..") ||
    raw.includes("\0") ||
    /[\r\n]/.test(raw)
  ) {
    throw new Error("Unsafe storage key rejected");
  }
  const hasAllowedPrefix = ALLOWED_STORAGE_PREFIXES.some((prefix) =>
    raw.startsWith(prefix)
  );
  if (!hasAllowedPrefix) {
    throw new Error("Storage key outside allowed institutional namespace");
  }
  return raw;
}

/**
 * Generates a unique, path-traversal-safe private B2 key for Zelle payment proofs.
 */
export function buildZelleProofStorageKey(params: {
  invoiceId: string;
  submissionId: string;
  safeFileName: string;
  nonce?: string;
}): string {
  const cleanInv = params.invoiceId.replace(/[^a-zA-Z0-9_-]/g, "");
  const cleanSub = params.submissionId.replace(/[^a-zA-Z0-9_-]/g, "");
  const cleanFile = sanitizeFileName(params.safeFileName);
  if (!cleanInv || !cleanSub || !cleanFile) {
    throw new Error("Invalid parameters for Zelle proof storage key");
  }
  const nonce = (params.nonce ?? crypto.randomBytes(6).toString("hex")).replace(
    /[^a-zA-Z0-9]/g,
    ""
  );
  return `finance/zelle/${cleanInv}/${cleanSub}/${nonce}-${cleanFile}`;
}

export function sanitizeFileName(fileName: string): string {
  return fileName
    .replace(/\.\./g, "")
    .replace(/[/\\]/g, "")
    .replace(/[\r\n\0"]/g, "")
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase()
    .slice(0, 120);
}

export function buildSafeContentDisposition(
  disposition: "inline" | "attachment",
  fileName: string
): string {
  const safe = sanitizeFileName(fileName) || "file";
  const encoded = encodeURIComponent(safe);
  return `${disposition}; filename="${safe}"; filename*=UTF-8''${encoded}`;
}

// =============================================================================
// Security: MIME, Extension & Magic-Byte Validation
// =============================================================================

export function validateUploadMagicBytes(
  mimeType: string,
  headerBytes: Uint8Array
): { valid: boolean; error?: string } {
  if (!headerBytes || headerBytes.length < 4) {
    return { valid: true };
  }
  const normalized = mimeType.trim().toLowerCase();
  const b = headerBytes;

  if (normalized === "application/pdf") {
    const isPdf = b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46; // %PDF
    return isPdf
      ? { valid: true }
      : { valid: false, error: "File content does not match PDF signature" };
  }
  if (normalized === "image/png") {
    const isPng = b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;
    return isPng
      ? { valid: true }
      : { valid: false, error: "File content does not match PNG signature" };
  }
  if (normalized === "image/jpeg") {
    const isJpg = b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
    return isJpg
      ? { valid: true }
      : { valid: false, error: "File content does not match JPEG signature" };
  }
  if (normalized === "image/webp") {
    const isWebp =
      b.length >= 12 &&
      b[0] === 0x52 &&
      b[1] === 0x49 &&
      b[2] === 0x46 &&
      b[3] === 0x46 &&
      b[8] === 0x57 &&
      b[9] === 0x45 &&
      b[10] === 0x42 &&
      b[11] === 0x50;
    return isWebp
      ? { valid: true }
      : { valid: false, error: "File content does not match WebP signature" };
  }
  if (normalized === "audio/wav" || normalized === "audio/x-wav") {
    const isWav =
      b.length >= 12 &&
      b[0] === 0x52 &&
      b[1] === 0x49 &&
      b[2] === 0x46 &&
      b[3] === 0x46 &&
      b[8] === 0x57 &&
      b[9] === 0x41 &&
      b[10] === 0x56 &&
      b[11] === 0x45;
    return isWav
      ? { valid: true }
      : { valid: false, error: "File content does not match WAV signature" };
  }
  if (normalized === "audio/mpeg") {
    const isId3 = b[0] === 0x49 && b[1] === 0x44 && b[2] === 0x33; // ID3
    const isFrameSync = b[0] === 0xff && (b[1] & 0xe0) === 0xe0;
    return isId3 || isFrameSync
      ? { valid: true }
      : { valid: false, error: "File content does not match MP3 signature" };
  }
  if (normalized === "video/webm") {
    const isEbml = b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3;
    return isEbml
      ? { valid: true }
      : { valid: false, error: "File content does not match WebM signature" };
  }
  if (
    normalized === "video/mp4" ||
    normalized === "audio/mp4" ||
    normalized === "audio/x-m4a"
  ) {
    const isFtyp =
      b.length >= 8 &&
      b[4] === 0x66 &&
      b[5] === 0x74 &&
      b[6] === 0x79 &&
      b[7] === 0x70; // ftyp
    return isFtyp
      ? { valid: true }
      : { valid: false, error: "File content does not match MP4/M4A signature" };
  }
  if (normalized === "audio/midi" || normalized === "audio/x-midi") {
    const isMidi = b[0] === 0x4d && b[1] === 0x54 && b[2] === 0x68 && b[3] === 0x64; // MThd
    return isMidi
      ? { valid: true }
      : { valid: false, error: "File content does not match MIDI signature" };
  }

  return { valid: true };
}

export function validateProxyUploadPolicy(params: {
  purpose: MediaUploadPurpose;
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
  headerBytes?: Uint8Array;
}): {
  valid: boolean;
  safeFileName: string;
  normalizedMime: string;
  maxBytes: number;
  error?: string;
} {
  const normalizedMime = params.mimeType.trim().toLowerCase();
  const safeFileName = sanitizeFileName(params.fileName);

  if (
    !params.fileName ||
    params.fileName.includes("..") ||
    params.fileName.includes("/") ||
    params.fileName.includes("\\") ||
    params.fileName.includes("\0")
  ) {
    return {
      valid: false,
      safeFileName: "",
      normalizedMime,
      maxBytes: 0,
      error: "Invalid filename: path traversal characters are forbidden",
    };
  }

  if (!safeFileName || !safeFileName.includes(".")) {
    return {
      valid: false,
      safeFileName: "",
      normalizedMime,
      maxBytes: 0,
      error: "Filename must include a valid file extension",
    };
  }

  const ext = `.${safeFileName.split(".").pop() ?? ""}`;
  const table =
    params.purpose === "zelle_proof"
      ? ZELLE_PROOF_ALLOWED_MIMES
      : params.purpose === "admissions_document"
        ? ADMISSIONS_ALLOWED_MIMES
        : CAMPUS_ALLOWED_MIMES;

  const allowedExts = table[normalizedMime];
  if (!allowedExts) {
    return {
      valid: false,
      safeFileName,
      normalizedMime,
      maxBytes: 0,
      error: `Unsupported file MIME type: ${normalizedMime}`,
    };
  }

  if (!allowedExts.includes(ext)) {
    return {
      valid: false,
      safeFileName,
      normalizedMime,
      maxBytes: 0,
      error: `File extension ${ext} does not match MIME type ${normalizedMime}`,
    };
  }

  const isMedia =
    normalizedMime.startsWith("audio/") || normalizedMime.startsWith("video/");
  const maxBytes =
    params.purpose === "zelle_proof"
      ? 10 * 1024 * 1024
      : params.purpose === "admissions_document"
        ? isMedia
          ? 25 * 1024 * 1024
          : 10 * 1024 * 1024
        : isMedia
          ? 250 * 1024 * 1024
          : 25 * 1024 * 1024;

  if (!Number.isFinite(params.fileSizeBytes) || params.fileSizeBytes <= 0) {
    return {
      valid: false,
      safeFileName,
      normalizedMime,
      maxBytes,
      error: "File must not be empty",
    };
  }

  if (params.fileSizeBytes > maxBytes) {
    const mb = Math.round(maxBytes / (1024 * 1024));
    return {
      valid: false,
      safeFileName,
      normalizedMime,
      maxBytes,
      error: `File exceeds maximum allowed size of ${mb} MB`,
    };
  }

  if (params.headerBytes && params.headerBytes.length > 0) {
    const magicCheck = validateUploadMagicBytes(normalizedMime, params.headerBytes);
    if (!magicCheck.valid) {
      return {
        valid: false,
        safeFileName,
        normalizedMime,
        maxBytes,
        error: magicCheck.error,
      };
    }
  }

  return { valid: true, safeFileName, normalizedMime, maxBytes };
}

// =============================================================================
// Rate Limiting for Authenticated Media Proxy Operations
// =============================================================================

const rateBuckets = new Map<string, number[]>();

export function checkMediaProxyRateLimit(params: {
  actorUid: string;
  action: "upload" | "download";
  nowMs?: number;
}): { allowed: boolean; retryAfterSeconds?: number } {
  const now = params.nowMs ?? Date.now();
  const windowMs = params.action === "upload" ? 10 * 60 * 1000 : 60 * 1000;
  const maxRequests = params.action === "upload" ? 30 : 240;
  const key = `${params.action}:${params.actorUid}`;

  const existing = rateBuckets.get(key) ?? [];
  const active = existing.filter((ts) => now - ts < windowMs);
  if (active.length >= maxRequests) {
    const oldest = active[0] ?? now;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((windowMs - (now - oldest)) / 1000)
    );
    rateBuckets.set(key, active);
    return { allowed: false, retryAfterSeconds };
  }
  active.push(now);
  rateBuckets.set(key, active);
  return { allowed: true };
}

export function resetMediaProxyRateLimits(): void {
  rateBuckets.clear();
}

// =============================================================================
// HTTP Range Header Validation
// =============================================================================

export interface ParsedByteRange {
  valid: boolean;
  normalizedHeader: string | null;
  start: number | null;
  end: number | null;
}

export function parseHttpRangeHeader(rangeHeader: string | null): ParsedByteRange {
  if (!rangeHeader) {
    return { valid: true, normalizedHeader: null, start: null, end: null };
  }
  const trimmed = rangeHeader.trim();
  const match = /^bytes=(\d*)-(\d*)$/.exec(trimmed);
  if (!match) {
    return { valid: false, normalizedHeader: null, start: null, end: null };
  }
  const [, startStr, endStr] = match;
  if (!startStr && !endStr) {
    return { valid: false, normalizedHeader: null, start: null, end: null };
  }
  const start = startStr ? Number(startStr) : null;
  const end = endStr ? Number(endStr) : null;
  if (
    (start !== null && (!Number.isSafeInteger(start) || start < 0)) ||
    (end !== null && (!Number.isSafeInteger(end) || end < 0))
  ) {
    return { valid: false, normalizedHeader: null, start: null, end: null };
  }
  if (start !== null && end !== null && start > end) {
    return { valid: false, normalizedHeader: null, start: null, end: null };
  }
  return {
    valid: true,
    normalizedHeader: `bytes=${startStr}-${endStr}`,
    start,
    end,
  };
}

// =============================================================================
// AWS Signature V4 Request Signing for S3-Compatible Backblaze B2
// =============================================================================

function hmacSha256(key: Buffer | string, data: string): Buffer {
  return crypto.createHmac("sha256", key).update(data, "utf8").digest();
}

function sha256Hex(data: Buffer | Uint8Array | string): string {
  return crypto.createHash("sha256").update(data).digest("hex");
}

function encodeStorageKey(storageKey: string): string {
  return storageKey
    .split("/")
    .map((seg) => encodeURIComponent(seg))
    .join("/");
}

interface SignedS3Request {
  url: string;
  headers: Record<string, string>;
}

export function signB2S3Request(params: {
  method: "GET" | "HEAD" | "PUT" | "POST" | "DELETE";
  storageKey: string;
  queryParams?: Record<string, string>;
  extraHeaders?: Record<string, string>;
  payloadHash?: string;
}): SignedS3Request | null {
  const storage = getServerStorageEnv();
  if (!storage.configured || !storage.config) {
    return null;
  }

  const safeKey = assertSafeStorageKey(params.storageKey);
  const { bucketName, region, endpoint, keyId, applicationKey } = storage.config;
  const endpointUrl = new URL(endpoint);
  const host = endpointUrl.host;

  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);
  const credentialScope = `${dateStamp}/${region}/s3/aws4_request`;

  const canonicalUri = `/${encodeURIComponent(bucketName)}/${encodeStorageKey(safeKey)}`;
  const payloadHash = params.payloadHash ?? "UNSIGNED-PAYLOAD";

  // Build sorted canonical query string (RFC 3986 encoding)
  const sortedQueryEntries = Object.entries(params.queryParams ?? {}).sort(
    ([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)
  );
  const canonicalQuery = sortedQueryEntries
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join("&");

  // Normalize headers for SigV4 signing
  const lowerHeaders: Record<string, string> = {
    host,
    "x-amz-content-sha256": payloadHash,
    "x-amz-date": amzDate,
  };
  for (const [k, v] of Object.entries(params.extraHeaders ?? {})) {
    if (v !== undefined && v !== null) {
      lowerHeaders[k.toLowerCase()] = String(v).trim();
    }
  }

  const signedHeaderKeys = Object.keys(lowerHeaders).sort();
  const canonicalHeaders = signedHeaderKeys
    .map((k) => `${k}:${lowerHeaders[k]}\n`)
    .join("");
  const signedHeaders = signedHeaderKeys.join(";");

  const canonicalRequest = [
    params.method,
    canonicalUri,
    canonicalQuery,
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join("\n");

  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join("\n");

  const kDate = hmacSha256(`AWS4${applicationKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, region);
  const kService = hmacSha256(kRegion, "s3");
  const kSigning = hmacSha256(kService, "aws4_request");
  const signature = hmacSha256(kSigning, stringToSign).toString("hex");

  const authorization = `AWS4-HMAC-SHA256 Credential=${keyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

  const outHeaders: Record<string, string> = {
    Host: host,
    "x-amz-date": amzDate,
    "x-amz-content-sha256": payloadHash,
    Authorization: authorization,
  };
  for (const [k, v] of Object.entries(params.extraHeaders ?? {})) {
    if (v !== undefined && v !== null) {
      outHeaders[k] = String(v).trim();
    }
  }

  const url = `${endpointUrl.protocol}//${host}${canonicalUri}${
    canonicalQuery ? `?${canonicalQuery}` : ""
  }`;
  return { url, headers: outHeaders };
}

// =============================================================================
// Streaming Single-Part & S3 Multipart Upload to Backblaze B2
// =============================================================================

export interface ProxyUploadResult {
  configured: boolean;
  uploaded: boolean;
  multipart: boolean;
  partsUploaded: number;
  verifiedSizeBytes: number | null;
  etag: string | null;
  error?: string;
}

function escapeXml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export async function abortB2MultipartUpload(params: {
  storageKey: string;
  uploadId: string;
  fetchImpl?: typeof fetch;
}): Promise<void> {
  const signed = signB2S3Request({
    method: "DELETE",
    storageKey: params.storageKey,
    queryParams: { uploadId: params.uploadId },
    payloadHash: sha256Hex(""),
  });
  if (!signed) return;
  const fetcher = params.fetchImpl ?? fetch;
  await fetcher(signed.url, {
    method: "DELETE",
    headers: signed.headers,
  }).catch(() => undefined);
}

export async function deleteB2Object(params: {
  storageKey: string;
  fetchImpl?: typeof fetch;
}): Promise<void> {
  const signed = signB2S3Request({
    method: "DELETE",
    storageKey: params.storageKey,
    payloadHash: sha256Hex(""),
  });
  if (!signed) return;
  const fetcher = params.fetchImpl ?? fetch;
  await fetcher(signed.url, {
    method: "DELETE",
    headers: signed.headers,
  }).catch(() => undefined);
}

/**
 * Streams a ReadableStream directly to Backblaze B2 without buffering the
 * full file in server memory. Uses single-part streaming PUT for smaller files
 * and S3 Multipart Upload (bounded to ~partSizeBytes RAM) for large audio/video.
 * Aborts incomplete multipart uploads on failure and verifies via HEAD.
 */
export async function streamUploadToB2(params: {
  storageKey: string;
  contentType: string;
  contentLength?: number | null;
  body: ReadableStream<Uint8Array>;
  maxBytes: number;
  signal?: AbortSignal;
  fetchImpl?: typeof fetch;
  multipartThresholdBytes?: number;
  partSizeBytes?: number;
  skipHeadVerification?: boolean;
}): Promise<ProxyUploadResult> {
  const storage = getServerStorageEnv();
  if (!storage.configured || !storage.config) {
    return {
      configured: false,
      uploaded: false,
      multipart: false,
      partsUploaded: 0,
      verifiedSizeBytes: null,
      etag: null,
      error: "Private Backblaze B2 storage is not configured on the server.",
    };
  }

  const safeKey = assertSafeStorageKey(params.storageKey);
  const fetcher = params.fetchImpl ?? fetch;
  const threshold =
    params.multipartThresholdBytes ?? DEFAULT_MULTIPART_THRESHOLD_BYTES;
  const partSize = Math.max(
    params.partSizeBytes ?? DEFAULT_MULTIPART_PART_SIZE_BYTES,
    1024 // allows small chunk sizes in unit tests while defaulting to 5MB in prod
  );

  const useMultipart =
    params.contentLength === null ||
    params.contentLength === undefined ||
    params.contentLength > threshold;

  if (!useMultipart && params.contentLength !== null && params.contentLength !== undefined) {
    if (params.contentLength > params.maxBytes) {
      return {
        configured: true,
        uploaded: false,
        multipart: false,
        partsUploaded: 0,
        verifiedSizeBytes: null,
        etag: null,
        error: "File exceeds maximum allowed size",
      };
    }

    const signed = signB2S3Request({
      method: "PUT",
      storageKey: safeKey,
      extraHeaders: {
        "Content-Type": params.contentType,
        "Content-Length": String(params.contentLength),
      },
      payloadHash: "UNSIGNED-PAYLOAD",
    });

    if (!signed) {
      return {
        configured: false,
        uploaded: false,
        multipart: false,
        partsUploaded: 0,
        verifiedSizeBytes: null,
        etag: null,
        error: "Backblaze B2 storage is not configured",
      };
    }

    // Stream directly with byte-count guard so a spoofed Content-Length cannot overflow maxBytes
    let seenBytes = 0;
    const guardedStream = params.body.pipeThrough(
      new TransformStream<Uint8Array, Uint8Array>({
        transform(chunk, controller) {
          seenBytes += chunk.byteLength;
          if (seenBytes > params.maxBytes) {
            controller.error(new Error("Upload stream exceeded maximum allowed size"));
            return;
          }
          controller.enqueue(chunk);
        },
      })
    );

    try {
      const init: RequestInit & { duplex: "half" } = {
        method: "PUT",
        headers: signed.headers,
        body: guardedStream,
        signal: params.signal,
        duplex: "half",
      };
      const putRes = await fetcher(signed.url, init);
      if (!putRes.ok) {
        return {
          configured: true,
          uploaded: false,
          multipart: false,
          partsUploaded: 0,
          verifiedSizeBytes: null,
          etag: null,
          error: `Backblaze B2 upload rejected with HTTP ${putRes.status}`,
        };
      }

      if (params.skipHeadVerification) {
        return {
          configured: true,
          uploaded: true,
          multipart: false,
          partsUploaded: 1,
          verifiedSizeBytes: seenBytes,
          etag: putRes.headers.get("etag")?.replace(/"/g, "") ?? null,
        };
      }

      const head = await verifyB2ObjectExists({
        storageKey: safeKey,
        fetchImpl: fetcher,
      });
      if (!head.exists) {
        return {
          configured: true,
          uploaded: false,
          multipart: false,
          partsUploaded: 1,
          verifiedSizeBytes: null,
          etag: null,
          error: head.error ?? "Uploaded object could not be verified via HEAD",
        };
      }

      return {
        configured: true,
        uploaded: true,
        multipart: false,
        partsUploaded: 1,
        verifiedSizeBytes: head.contentLength,
        etag: head.etag,
      };
    } catch (err) {
      return {
        configured: true,
        uploaded: false,
        multipart: false,
        partsUploaded: 0,
        verifiedSizeBytes: null,
        etag: null,
        error:
          err instanceof Error ? err.message : "Streaming upload to B2 failed",
      };
    }
  }

  // ---------------------------------------------------------------------------
  // S3 Multipart Upload Path (bounded memory for large audio/video files)
  // ---------------------------------------------------------------------------
  let uploadId: string | null = null;
  let partsUploaded = 0;

  try {
    const createReq = signB2S3Request({
      method: "POST",
      storageKey: safeKey,
      queryParams: { uploads: "" },
      extraHeaders: { "Content-Type": params.contentType },
      payloadHash: sha256Hex(""),
    });
    if (!createReq) {
      return {
        configured: false,
        uploaded: false,
        multipart: true,
        partsUploaded: 0,
        verifiedSizeBytes: null,
        etag: null,
        error: "Backblaze B2 storage is not configured",
      };
    }

    const createRes = await fetcher(createReq.url, {
      method: "POST",
      headers: createReq.headers,
      signal: params.signal,
    });
    if (!createRes.ok) {
      return {
        configured: true,
        uploaded: false,
        multipart: true,
        partsUploaded: 0,
        verifiedSizeBytes: null,
        etag: null,
        error: `Failed to initiate B2 multipart upload (HTTP ${createRes.status})`,
      };
    }

    const createXml = await createRes.text();
    const idMatch = /<UploadId>([^<]+)<\/UploadId>/.exec(createXml);
    if (!idMatch?.[1]) {
      throw new Error("Backblaze B2 did not return a valid multipart UploadId");
    }
    uploadId = idMatch[1];

    const completedParts: Array<{ partNumber: number; etag: string }> = [];
    const reader = params.body.getReader();
    let bufferChunks: Uint8Array[] = [];
    let bufferedBytes = 0;
    let totalBytes = 0;
    let partNumber = 1;

    const flushPart = async (partBuffer: Uint8Array) => {
      const partHash = sha256Hex(partBuffer);
      const partReq = signB2S3Request({
        method: "PUT",
        storageKey: safeKey,
        queryParams: {
          partNumber: String(partNumber),
          uploadId: uploadId!,
        },
        extraHeaders: {
          "Content-Length": String(partBuffer.byteLength),
        },
        payloadHash: partHash,
      });
      if (!partReq) throw new Error("Backblaze B2 storage is not configured");

      const partRes = await fetcher(partReq.url, {
        method: "PUT",
        headers: partReq.headers,
        body: Buffer.from(partBuffer),
        signal: params.signal,
      });
      if (!partRes.ok) {
        throw new Error(
          `B2 multipart part ${partNumber} failed (HTTP ${partRes.status})`
        );
      }
      const etag = partRes.headers.get("etag") ?? "";
      if (!etag) {
        throw new Error(`B2 multipart part ${partNumber} missing ETag`);
      }
      completedParts.push({ partNumber, etag });
      partsUploaded += 1;
      partNumber += 1;
    };

    while (true) {
      if (params.signal?.aborted) {
        throw new Error("Client disconnected during multipart upload");
      }
      const { done, value } = await reader.read();
      if (done) break;
      if (!value || value.byteLength === 0) continue;

      totalBytes += value.byteLength;
      if (totalBytes > params.maxBytes) {
        await reader.cancel().catch(() => undefined);
        throw new Error("Upload stream exceeded maximum allowed size");
      }

      bufferChunks.push(value);
      bufferedBytes += value.byteLength;

      while (bufferedBytes >= partSize) {
        const merged = Buffer.concat(bufferChunks);
        const toUpload = merged.subarray(0, partSize);
        const remainder = merged.subarray(partSize);
        await flushPart(toUpload);
        bufferChunks = remainder.byteLength > 0 ? [remainder] : [];
        bufferedBytes = remainder.byteLength;
      }
    }

    if (bufferedBytes > 0) {
      await flushPart(Buffer.concat(bufferChunks));
      bufferChunks = [];
      bufferedBytes = 0;
    }

    if (completedParts.length === 0) {
      throw new Error("Empty file cannot be uploaded");
    }

    const completeXml =
      `<CompleteMultipartUpload>` +
      completedParts
        .map(
          (p) =>
            `<Part><PartNumber>${p.partNumber}</PartNumber><ETag>${escapeXml(
              p.etag
            )}</ETag></Part>`
        )
        .join("") +
      `</CompleteMultipartUpload>`;

    const completeReq = signB2S3Request({
      method: "POST",
      storageKey: safeKey,
      queryParams: { uploadId },
      extraHeaders: {
        "Content-Type": "application/xml",
        "Content-Length": String(Buffer.byteLength(completeXml, "utf8")),
      },
      payloadHash: sha256Hex(completeXml),
    });
    if (!completeReq) throw new Error("Backblaze B2 storage is not configured");

    const completeRes = await fetcher(completeReq.url, {
      method: "POST",
      headers: completeReq.headers,
      body: completeXml,
      signal: params.signal,
    });
    if (!completeRes.ok) {
      throw new Error(
        `Failed to complete B2 multipart upload (HTTP ${completeRes.status})`
      );
    }

    // Clear uploadId so catch block does not abort a completed upload
    uploadId = null;

    if (params.skipHeadVerification) {
      return {
        configured: true,
        uploaded: true,
        multipart: true,
        partsUploaded,
        verifiedSizeBytes: totalBytes,
        etag: null,
      };
    }

    const head = await verifyB2ObjectExists({
      storageKey: safeKey,
      fetchImpl: fetcher,
    });
    if (!head.exists) {
      return {
        configured: true,
        uploaded: false,
        multipart: true,
        partsUploaded,
        verifiedSizeBytes: null,
        etag: null,
        error: head.error ?? "Uploaded multipart object could not be verified via HEAD",
      };
    }

    return {
      configured: true,
      uploaded: true,
      multipart: true,
      partsUploaded,
      verifiedSizeBytes: head.contentLength,
      etag: head.etag,
    };
  } catch (err) {
    if (uploadId) {
      await abortB2MultipartUpload({
        storageKey: safeKey,
        uploadId,
        fetchImpl: fetcher,
      });
    }
    return {
      configured: true,
      uploaded: false,
      multipart: true,
      partsUploaded,
      verifiedSizeBytes: null,
      etag: null,
      error:
        err instanceof Error ? err.message : "Multipart upload to B2 failed",
    };
  }
}

// =============================================================================
// Streaming Download & HTTP Range Playback Proxy (GET & HEAD)
// =============================================================================

export async function proxyB2ObjectStream(params: {
  storageKey: string;
  method: "GET" | "HEAD";
  rangeHeader?: string | null;
  fileName: string;
  fallbackContentType?: string;
  disposition?: "inline" | "attachment";
  signal?: AbortSignal;
  fetchImpl?: typeof fetch;
}): Promise<Response> {
  let safeKey: string;
  try {
    safeKey = assertSafeStorageKey(params.storageKey);
  } catch {
    return new Response(JSON.stringify({ error: "Invalid media reference" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const parsedRange = parseHttpRangeHeader(params.rangeHeader ?? null);
  if (!parsedRange.valid) {
    return new Response(JSON.stringify({ error: "Malformed Range header" }), {
      status: 416,
      headers: {
        "Content-Type": "application/json",
        "Accept-Ranges": "bytes",
      },
    });
  }

  const extraHeaders: Record<string, string> = {};
  if (parsedRange.normalizedHeader && params.method === "GET") {
    extraHeaders["Range"] = parsedRange.normalizedHeader;
  }

  const signed = signB2S3Request({
    method: params.method,
    storageKey: safeKey,
    extraHeaders,
    payloadHash: sha256Hex(""),
  });

  if (!signed) {
    return new Response(
      JSON.stringify({
        error: "Private Backblaze B2 storage is not configured on the server.",
      }),
      { status: 503, headers: { "Content-Type": "application/json" } }
    );
  }

  const fetcher = params.fetchImpl ?? fetch;

  try {
    const upstream = await fetcher(signed.url, {
      method: params.method,
      headers: signed.headers,
      signal: params.signal,
    });

    if (upstream.status === 404) {
      return new Response(JSON.stringify({ error: "Media object not found" }), {
        status: 404,
        headers: { "Content-Type": "application/json" },
      });
    }

    if (upstream.status === 416) {
      const headers = new Headers({
        "Accept-Ranges": "bytes",
        "Cache-Control": "private, no-store",
      });
      const cr = upstream.headers.get("content-range");
      if (cr) headers.set("Content-Range", cr);
      return new Response(null, { status: 416, headers });
    }

    if (!upstream.ok && upstream.status !== 206) {
      return new Response(
        JSON.stringify({ error: "Private storage gateway temporarily unavailable" }),
        { status: 502, headers: { "Content-Type": "application/json" } }
      );
    }

    const contentType =
      upstream.headers.get("content-type") ||
      params.fallbackContentType ||
      "application/octet-stream";

    const isMediaStream =
      contentType.startsWith("audio/") || contentType.startsWith("video/");

    const outHeaders = new Headers({
      "Content-Type": contentType,
      "Accept-Ranges": "bytes",
      "Content-Disposition": buildSafeContentDisposition(
        params.disposition ?? (isMediaStream ? "inline" : "inline"),
        params.fileName
      ),
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": isMediaStream
        ? "private, max-age=60, must-revalidate"
        : "private, no-store",
    });

    const contentLength = upstream.headers.get("content-length");
    if (contentLength) outHeaders.set("Content-Length", contentLength);

    const contentRange = upstream.headers.get("content-range");
    if (contentRange) outHeaders.set("Content-Range", contentRange);

    const etag = upstream.headers.get("etag");
    if (etag) outHeaders.set("ETag", etag);

    const lastModified = upstream.headers.get("last-modified");
    if (lastModified) outHeaders.set("Last-Modified", lastModified);

    // Stream body directly without buffering into memory; HEAD returns null body
    return new Response(params.method === "HEAD" ? null : upstream.body, {
      status: upstream.status === 206 ? 206 : 200,
      headers: outHeaders,
    });
  } catch (err) {
    if (params.signal?.aborted) {
      return new Response(null, { status: 499 });
    }
    return new Response(
      JSON.stringify({
        error:
          err instanceof Error
            ? "Private storage stream error"
            : "Private storage unavailable",
      }),
      { status: 502, headers: { "Content-Type": "application/json" } }
    );
  }
}

/**
 * Peeks the first N bytes from a ReadableStream without buffering the rest of
 * the stream, returning both the header bytes (for magic-byte validation) and
 * a new ReadableStream that replays those exact bytes followed by the remainder.
 */
export async function peekStreamHeaderBytes(
  stream: ReadableStream<Uint8Array>,
  peekLength = 16
): Promise<{
  headerBytes: Uint8Array;
  replayStream: ReadableStream<Uint8Array>;
}> {
  const reader = stream.getReader();
  const collected: Uint8Array[] = [];
  let total = 0;

  while (total < peekLength) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value && value.byteLength > 0) {
      collected.push(value);
      total += value.byteLength;
    }
  }

  const merged = Buffer.concat(collected);
  const headerBytes = new Uint8Array(merged.subarray(0, Math.min(peekLength, merged.byteLength)));

  let emittedInitial = false;
  const replayStream = new ReadableStream<Uint8Array>({
    async pull(controller) {
      if (!emittedInitial) {
        emittedInitial = true;
        if (merged.byteLength > 0) {
          controller.enqueue(new Uint8Array(merged));
          return;
        }
      }
      const { done, value } = await reader.read();
      if (done) {
        controller.close();
        return;
      }
      if (value) controller.enqueue(value);
    },
    cancel(reason) {
      return reader.cancel(reason);
    },
  });

  return { headerBytes, replayStream };
}
