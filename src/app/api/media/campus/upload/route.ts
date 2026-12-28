import { NextRequest, NextResponse } from "next/server";
import {
  AuthorizationError,
  requirePermission,
} from "@/lib/auth/server-auth";
import { initiateCampusMediaUploadSchema } from "@/lib/db/campus-models";
import { getCourseById } from "@/lib/db/repositories/courses.repository";
import { getAdminDb } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { nowTimestamp } from "@/lib/firebase/timestamps";
import { writeAuditLog } from "@/lib/db/repositories/audit-logs.repository";
import { buildCampusMediaStorageKey } from "@/lib/storage/b2-storage";
import {
  checkMediaProxyRateLimit,
  peekStreamHeaderBytes,
  streamUploadToB2,
  validateProxyUploadPolicy,
} from "@/lib/storage/b2-proxy";
import { getMediaAssetById } from "@/lib/db/repositories/campus.repository";
import { isAdminRole } from "@/lib/auth/roles";
import { handleApiError } from "@/lib/api/error-response";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function decodeHeader(value: string | null): string {
  if (!value) return "";
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/**
 * POST /api/media/campus/upload
 * Centralized Railway B2 Upload Proxy for Music Campus media & practical student submissions.
 * Supports:
 * - Streaming binary upload (`Content-Type: application/octet-stream` or actual file MIME + `x-media-*` headers)
 * - `multipart/form-data` with `file` and metadata fields
 * Never exposes B2 credentials or raw storage keys to the browser.
 */
export async function POST(request: NextRequest) {
  try {
    const user = await requirePermission("campus_media:upload");

    const rate = checkMediaProxyRateLimit({
      actorUid: user.uid,
      action: "upload",
    });
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Upload rate limit exceeded. Please wait and try again." },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfterSeconds ?? 60) },
        }
      );
    }

    const reqContentType = request.headers.get("content-type") ?? "";
    let rawMeta: Record<string, unknown>;
    let rawStream: ReadableStream<Uint8Array>;
    let declaredLength: number | null = null;

    if (reqContentType.includes("multipart/form-data")) {
      const form = await request.formData();
      const file = form.get("file");
      if (!(file instanceof File)) {
        return NextResponse.json(
          { error: "A file field is required" },
          { status: 400 }
        );
      }
      rawMeta = {
        scope: String(form.get("scope") ?? ""),
        ownerId: String(form.get("ownerId") ?? ""),
        programId: String(form.get("programId") ?? ""),
        academicLevelId: form.get("academicLevelId")
          ? String(form.get("academicLevelId"))
          : null,
        title: String(form.get("title") ?? file.name),
        fileName: file.name,
        mimeType:
          String(form.get("mimeType") ?? "") ||
          file.type ||
          "application/octet-stream",
        fileSizeBytes: file.size,
        visibility: String(form.get("visibility") ?? "enrolled_students"),
      };
      rawStream = file.stream();
      declaredLength = file.size;
    } else {
      if (!request.body) {
        return NextResponse.json(
          { error: "Request body stream is required" },
          { status: 400 }
        );
      }
      const clHeader = request.headers.get("x-media-file-size") ?? request.headers.get("content-length");
      const parsedLen = clHeader ? Number(clHeader) : NaN;
      declaredLength = Number.isFinite(parsedLen) && parsedLen > 0 ? parsedLen : null;

      rawMeta = {
        scope: decodeHeader(request.headers.get("x-media-scope")),
        ownerId: decodeHeader(request.headers.get("x-media-owner-id")),
        programId: decodeHeader(request.headers.get("x-media-program-id")),
        academicLevelId:
          decodeHeader(request.headers.get("x-media-level-id")) || null,
        title: decodeHeader(request.headers.get("x-media-title")),
        fileName: decodeHeader(request.headers.get("x-media-filename")),
        mimeType:
          decodeHeader(request.headers.get("x-media-mime-type")) ||
          reqContentType.split(";")[0]?.trim() ||
          "application/octet-stream",
        fileSizeBytes: declaredLength ?? 0,
        visibility:
          decodeHeader(request.headers.get("x-media-visibility")) ||
          "enrolled_students",
      };
      rawStream = request.body;
    }

    const parsed = initiateCampusMediaUploadSchema.safeParse(rawMeta);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ?? "Invalid media upload metadata",
        },
        { status: 400 }
      );
    }

    const d = parsed.data;

    // Scope-based RBAC & ownership enforcement
    if (user.role === "student" && d.scope !== "assignment_submission") {
      throw new AuthorizationError(
        "Students may only upload practical assignment submissions",
        403
      );
    }
    if (
      user.role === "teacher" &&
      (d.scope === "course_lesson" ||
        d.scope === "backing_track" ||
        d.scope === "quiz_prompt")
    ) {
      const course = await getCourseById(d.ownerId);
      if (!course || course.instructorId !== user.uid) {
        throw new AuthorizationError(
          "Teachers may only upload course media for their assigned courses",
          403
        );
      }
    } else if (
      !isAdminRole(user.role) &&
      user.role !== "student" &&
      user.role !== "teacher"
    ) {
      throw new AuthorizationError("Not authorized to upload campus media", 403);
    }

    // Peek header bytes without buffering full file for magic-byte validation
    const { headerBytes, replayStream } = await peekStreamHeaderBytes(
      rawStream,
      16
    );
    const policy = validateProxyUploadPolicy({
      purpose: "campus_media",
      fileName: d.fileName,
      mimeType: d.mimeType,
      fileSizeBytes: d.fileSizeBytes,
      headerBytes,
    });
    if (!policy.valid) {
      await replayStream.cancel().catch(() => undefined);
      return NextResponse.json(
        { error: policy.error ?? "File failed upload policy validation" },
        { status: 400 }
      );
    }

    // Generate server-side storage key (never accepting caller-supplied keys)
    const db = getAdminDb();
    const ref = db.collection(COLLECTIONS.mediaAssets).doc();
    const storageKey = buildCampusMediaStorageKey({
      scope: d.scope,
      ownerId: d.ownerId,
      assetId: ref.id,
      safeFileName: policy.safeFileName,
    });

    const now = nowTimestamp();
    await ref.set({
      scope: d.scope,
      ownerId: d.ownerId,
      programId: d.programId,
      academicLevelId: d.academicLevelId ?? null,
      title: d.title,
      fileName: d.fileName,
      safeFileName: policy.safeFileName,
      mimeType: policy.normalizedMime,
      fileSizeBytes: d.fileSizeBytes,
      verifiedSizeBytes: null,
      storageKey,
      uploadStatus: "pending_upload",
      uploadExpiresAt: null,
      etag: null,
      visibility: d.visibility,
      uploadedByUid: user.uid,
      createdAt: now,
      updatedAt: now,
    });

    // Stream directly to Backblaze B2 (single-part or multipart) + HEAD verify
    const uploadResult = await streamUploadToB2({
      storageKey,
      contentType: policy.normalizedMime,
      contentLength: declaredLength,
      body: replayStream,
      maxBytes: policy.maxBytes,
      signal: request.signal,
    });

    if (!uploadResult.configured) {
      await ref.update({ uploadStatus: "upload_failed", updatedAt: nowTimestamp() });
      return NextResponse.json(
        {
          error:
            "Private Backblaze B2 storage is not configured on the server.",
          configured: false,
        },
        { status: 503 }
      );
    }

    if (!uploadResult.uploaded) {
      await ref.update({ uploadStatus: "upload_failed", updatedAt: nowTimestamp() });
      return NextResponse.json(
        {
          error:
            uploadResult.error ??
            "Failed to stream and verify media upload in private storage",
        },
        { status: 422 }
      );
    }

    await ref.update({
      uploadStatus: "uploaded",
      verifiedSizeBytes: uploadResult.verifiedSizeBytes,
      etag: uploadResult.etag,
      updatedAt: nowTimestamp(),
    });

    await writeAuditLog({
      action: "campus.media_uploaded",
      actorUid: user.uid,
      actorRole: user.role,
      targetCollection: COLLECTIONS.mediaAssets,
      targetId: ref.id,
      summary: `Proxy-streamed private B2 upload for ${d.scope} (${policy.safeFileName})`,
      metadata: {
        scope: d.scope,
        ownerId: d.ownerId,
        multipart: uploadResult.multipart,
        partsUploaded: uploadResult.partsUploaded,
        verifiedSizeBytes: uploadResult.verifiedSizeBytes,
      },
    });

    const saved = (await getMediaAssetById(ref.id))!;
    const { storageKey: _k, ...safeAsset } = saved;
    void _k;

    return NextResponse.json(
      {
        asset: safeAsset,
        streamUrl: `/api/media/campus/${encodeURIComponent(safeAsset.id)}`,
      },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error, "Failed to proxy campus media upload");
  }
}
