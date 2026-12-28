import crypto from "crypto";
import { getServerStorageEnv } from "@/lib/env";
import { isAdminRole } from "@/lib/auth/roles";
import type { UserDocument } from "@/lib/db/models";
import type { AcademicResourceDocument } from "@/lib/db/academic-models";

/**
 * Generates a deterministic, sanitized Backblaze B2 object key.
 */
export function buildAcademicStorageKey(params: {
  programId: string;
  academicLevelId: string;
  resourceId: string;
  fileName: string;
}): string {
  const safeName = params.fileName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 120);

  return `academic/${params.programId}/${params.academicLevelId}/${params.resourceId}/${safeName || "resource"}`;
}

/**
 * Authoritative server-side resource visibility check.
 */
export function canUserAccessResource(params: {
  user: UserDocument | null;
  resource: Pick<AcademicResourceDocument, "visibility" | "programId">;
  enrolledProgramIds?: string[];
  assignedProgramIds?: string[];
}): boolean {
  const { user, resource, enrolledProgramIds = [], assignedProgramIds = [] } =
    params;

  if (resource.visibility === "public") return true;
  if (!user) return false;
  if (isAdminRole(user.role)) return true;

  switch (resource.visibility) {
    case "administrators":
      return false;
    case "assigned_teachers":
      return (
        user.role === "teacher" &&
        assignedProgramIds.includes(resource.programId)
      );
    case "enrolled_students":
      if (user.role === "teacher") {
        return assignedProgramIds.includes(resource.programId);
      }
      if (user.role === "student") {
        return enrolledProgramIds.includes(resource.programId);
      }
      return false;
    case "authenticated_students":
      return user.role === "student" || user.role === "teacher";
    default:
      return false;
  }
}

function hmacSha256(key: Buffer | string, data: string): Buffer {
  return crypto.createHmac("sha256", key).update(data, "utf8").digest();
}

function sha256Hex(data: string): string {
  return crypto.createHash("sha256").update(data, "utf8").digest("hex");
}

/**
 * Generates a temporary AWS Signature V4 presigned GET URL for Backblaze B2 S3-compatible API.
 * Credentials remain strictly server-side and are never exposed to the browser.
 */
export function createSignedB2DownloadUrl(params: {
  storageKey: string;
  expiresInSeconds?: number;
}): { configured: boolean; url: string | null; expiresInSeconds: number } {
  const expires = Math.min(Math.max(params.expiresInSeconds ?? 300, 60), 3600);
  const storage = getServerStorageEnv();

  if (!storage.configured || !storage.config) {
    return { configured: false, url: null, expiresInSeconds: expires };
  }

  const { bucketName, region, endpoint, keyId, applicationKey } = storage.config;
  const endpointUrl = new URL(endpoint);
  const host = endpointUrl.host;

  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);
  const credentialScope = `${dateStamp}/${region}/s3/aws4_request`;

  const encodedKey = params.storageKey
    .split("/")
    .map((seg) => encodeURIComponent(seg))
    .join("/");
  const canonicalUri = `/${encodeURIComponent(bucketName)}/${encodedKey}`;

  const queryParams = new URLSearchParams({
    "X-Amz-Algorithm": "AWS4-HMAC-SHA256",
    "X-Amz-Credential": `${keyId}/${credentialScope}`,
    "X-Amz-Date": amzDate,
    "X-Amz-Expires": String(expires),
    "X-Amz-SignedHeaders": "host",
  });
  queryParams.sort();

  const canonicalQuery = queryParams.toString();
  const canonicalHeaders = `host:${host}\n`;
  const canonicalRequest = [
    "GET",
    canonicalUri,
    canonicalQuery,
    canonicalHeaders,
    "host",
    "UNSIGNED-PAYLOAD",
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

  const signedUrl = `${endpointUrl.protocol}//${host}${canonicalUri}?${canonicalQuery}&X-Amz-Signature=${signature}`;
  return { configured: true, url: signedUrl, expiresInSeconds: expires };
}

/**
 * Generates a unique, path-traversal-safe private Backblaze B2 object key for admission/onboarding documents.
 */
export function buildAdmissionDocumentStorageKey(params: {
  applicationId: string;
  documentId: string;
  safeFileName: string;
  nonce?: string;
}): string {
  const cleanAppId = params.applicationId.replace(/[^a-zA-Z0-9_-]/g, "");
  const cleanDocId = params.documentId.replace(/[^a-zA-Z0-9_-]/g, "");
  const cleanFile = params.safeFileName
    .replace(/\.\./g, "")
    .replace(/[/\\]/g, "")
    .replace(/[^a-z0-9._-]+/gi, "-")
    .toLowerCase()
    .slice(0, 120);

  if (!cleanAppId || !cleanDocId || !cleanFile) {
    throw new Error("Invalid parameters for admission document storage key");
  }

  const nonce = (params.nonce ?? crypto.randomBytes(6).toString("hex")).replace(
    /[^a-zA-Z0-9]/g,
    ""
  );
  return `admissions/${cleanAppId}/${cleanDocId}/${nonce}-${cleanFile}`;
}

/**
 * Generates a unique, path-traversal-safe private Backblaze B2 object key for Campus LMS media,
 * backing tracks, digital sheet music, and student practical audio/video submissions.
 */
export function buildCampusMediaStorageKey(params: {
  scope: string;
  ownerId: string;
  assetId: string;
  safeFileName: string;
  nonce?: string;
}): string {
  const cleanScope = params.scope.replace(/[^a-z0-9_-]/gi, "").toLowerCase();
  const cleanOwner = params.ownerId.replace(/[^a-zA-Z0-9_-]/g, "");
  const cleanAsset = params.assetId.replace(/[^a-zA-Z0-9_-]/g, "");
  const cleanFile = params.safeFileName
    .replace(/\.\./g, "")
    .replace(/[/\\]/g, "")
    .replace(/[^a-z0-9._-]+/gi, "-")
    .toLowerCase()
    .slice(0, 120);

  if (!cleanScope || !cleanOwner || !cleanAsset || !cleanFile) {
    throw new Error("Invalid parameters for campus media storage key");
  }

  const nonce = (params.nonce ?? crypto.randomBytes(6).toString("hex")).replace(
    /[^a-zA-Z0-9]/g,
    ""
  );
  return `campus/${cleanScope}/${cleanOwner}/${cleanAsset}/${nonce}-${cleanFile}`;
}

/**
 * Generates a temporary AWS Signature V4 presigned PUT URL for private Backblaze B2 uploads.
 * Signs host + content-type so clients cannot upload a different MIME type than authorized.
 */
export function createSignedB2UploadUrl(params: {
  storageKey: string;
  contentType: string;
  expiresInSeconds?: number;
}): {
  configured: boolean;
  url: string | null;
  method: "PUT";
  requiredHeaders: Record<string, string>;
  expiresInSeconds: number;
  expiresAt: string;
} {
  const expires = Math.min(Math.max(params.expiresInSeconds ?? 300, 60), 900);
  const expiresAt = new Date(Date.now() + expires * 1000).toISOString();
  const storage = getServerStorageEnv();

  if (!storage.configured || !storage.config) {
    return {
      configured: false,
      url: null,
      method: "PUT",
      requiredHeaders: { "Content-Type": params.contentType },
      expiresInSeconds: expires,
      expiresAt,
    };
  }

  const { bucketName, region, endpoint, keyId, applicationKey } = storage.config;
  const endpointUrl = new URL(endpoint);
  const host = endpointUrl.host;

  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);
  const credentialScope = `${dateStamp}/${region}/s3/aws4_request`;

  const encodedKey = params.storageKey
    .split("/")
    .map((seg) => encodeURIComponent(seg))
    .join("/");
  const canonicalUri = `/${encodeURIComponent(bucketName)}/${encodedKey}`;

  const signedHeaders = "content-type;host";
  const queryParams = new URLSearchParams({
    "X-Amz-Algorithm": "AWS4-HMAC-SHA256",
    "X-Amz-Credential": `${keyId}/${credentialScope}`,
    "X-Amz-Date": amzDate,
    "X-Amz-Expires": String(expires),
    "X-Amz-SignedHeaders": signedHeaders,
  });
  queryParams.sort();

  const canonicalQuery = queryParams.toString();
  const canonicalHeaders = `content-type:${params.contentType}\nhost:${host}\n`;
  const canonicalRequest = [
    "PUT",
    canonicalUri,
    canonicalQuery,
    canonicalHeaders,
    signedHeaders,
    "UNSIGNED-PAYLOAD",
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

  const signedUrl = `${endpointUrl.protocol}//${host}${canonicalUri}?${canonicalQuery}&X-Amz-Signature=${signature}`;
  return {
    configured: true,
    url: signedUrl,
    method: "PUT",
    requiredHeaders: { "Content-Type": params.contentType },
    expiresInSeconds: expires,
    expiresAt,
  };
}

export interface B2ObjectVerificationResult {
  configured: boolean;
  exists: boolean;
  contentLength: number | null;
  contentType: string | null;
  etag: string | null;
  error?: string;
}

/**
 * Verifies an uploaded object's existence and metadata in Backblaze B2 using a signed HEAD request.
 * Never marks an upload complete unless Backblaze B2 confirms the object exists.
 */
export async function verifyB2ObjectExists(params: {
  storageKey: string;
  fetchImpl?: typeof fetch;
}): Promise<B2ObjectVerificationResult> {
  const storage = getServerStorageEnv();
  if (!storage.configured || !storage.config) {
    return {
      configured: false,
      exists: false,
      contentLength: null,
      contentType: null,
      etag: null,
      error: "Backblaze B2 storage is not configured",
    };
  }

  const { bucketName, region, endpoint, keyId, applicationKey } = storage.config;
  const endpointUrl = new URL(endpoint);
  const host = endpointUrl.host;

  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);
  const credentialScope = `${dateStamp}/${region}/s3/aws4_request`;

  const encodedKey = params.storageKey
    .split("/")
    .map((seg) => encodeURIComponent(seg))
    .join("/");
  const canonicalUri = `/${encodeURIComponent(bucketName)}/${encodedKey}`;
  const emptyPayloadHash = sha256Hex("");

  const signedHeaders = "host;x-amz-content-sha256;x-amz-date";
  const canonicalHeaders = `host:${host}\nx-amz-content-sha256:${emptyPayloadHash}\nx-amz-date:${amzDate}\n`;
  const canonicalRequest = [
    "HEAD",
    canonicalUri,
    "",
    canonicalHeaders,
    signedHeaders,
    emptyPayloadHash,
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
  const url = `${endpointUrl.protocol}//${host}${canonicalUri}`;
  const fetcher = params.fetchImpl ?? fetch;

  try {
    const res = await fetcher(url, {
      method: "HEAD",
      headers: {
        Host: host,
        "x-amz-date": amzDate,
        "x-amz-content-sha256": emptyPayloadHash,
        Authorization: authorization,
      },
    });

    if (res.status === 404) {
      return {
        configured: true,
        exists: false,
        contentLength: null,
        contentType: null,
        etag: null,
        error: "Uploaded object not found in storage",
      };
    }

    if (!res.ok) {
      return {
        configured: true,
        exists: false,
        contentLength: null,
        contentType: null,
        etag: null,
        error: `Storage verification returned HTTP ${res.status}`,
      };
    }

    const rawLen = res.headers.get("content-length");
    const contentLength = rawLen !== null ? Number(rawLen) : null;
    const contentType = res.headers.get("content-type");
    const etag = res.headers.get("etag")?.replace(/"/g, "") ?? null;

    return {
      configured: true,
      exists: true,
      contentLength:
        contentLength !== null && Number.isFinite(contentLength)
          ? contentLength
          : null,
      contentType,
      etag,
    };
  } catch (err) {
    return {
      configured: true,
      exists: false,
      contentLength: null,
      contentType: null,
      etag: null,
      error:
        err instanceof Error ? err.message : "Failed to verify storage object",
    };
  }
}
