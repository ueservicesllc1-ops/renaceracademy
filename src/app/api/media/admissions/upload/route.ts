import { NextRequest, NextResponse } from "next/server";
import {
  AuthorizationError,
  checkUserPermission,
  requireAuth,
} from "@/lib/auth/server-auth";
import { initiateDocumentUploadSchema } from "@/lib/db/admissions-lifecycle-models";
import {
  getAdmissionDocumentById,
  getApplicationById,
  getStudentOnboarding,
  isVerifiedGuardianForStudent,
} from "@/lib/db/repositories/admissions-lifecycle.repository";
import { getStudentByUserId } from "@/lib/db/repositories/students.repository";
import { getAdminDb } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { nowTimestamp } from "@/lib/firebase/timestamps";
import { writeAuditLog } from "@/lib/db/repositories/audit-logs.repository";
import { buildAdmissionDocumentStorageKey } from "@/lib/storage/b2-storage";
import {
  checkMediaProxyRateLimit,
  peekStreamHeaderBytes,
  streamUploadToB2,
  validateProxyUploadPolicy,
} from "@/lib/storage/b2-proxy";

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

async function assertCanUploadForApplication(params: {
  user: Awaited<ReturnType<typeof requireAuth>>;
  applicationId: string;
  studentId?: string | null;
}): Promise<{ resolvedStudentId: string | null }> {
  const { user, applicationId, studentId } = params;

  if (checkUserPermission(user, "admissions:documents:manage")) {
    return { resolvedStudentId: studentId ?? null };
  }

  if (user.role === "student") {
    const stu = await getStudentByUserId(user.uid);
    if (!stu) {
      throw new AuthorizationError("Student profile not found", 403);
    }
    if (studentId && studentId !== stu.id) {
      throw new AuthorizationError(
        "Students may only upload documents for their own record",
        403
      );
    }
    const onboarding = await getStudentOnboarding(stu.id);
    const app = await getApplicationById(applicationId);
    const ownsApp =
      onboarding?.applicationId === applicationId ||
      app?.convertedStudentId === stu.id ||
      applicationId === `onboarding_${stu.id}`;
    if (!ownsApp) {
      throw new AuthorizationError(
        "You are not authorized to upload documents for this application",
        403
      );
    }
    return { resolvedStudentId: stu.id };
  }

  if (user.role === "parent") {
    const targetStudentId =
      studentId ?? (await getApplicationById(applicationId))?.convertedStudentId;
    if (!targetStudentId) {
      throw new AuthorizationError(
        "Verified guardian access requires an associated student record",
        403
      );
    }
    const verified = await isVerifiedGuardianForStudent(
      user.uid,
      targetStudentId
    );
    if (!verified) {
      throw new AuthorizationError(
        "Explicitly verified guardian relationship is required",
        403
      );
    }
    return { resolvedStudentId: targetStudentId };
  }

  throw new AuthorizationError(
    "You do not have permission to upload admission documents",
    403
  );
}

/**
 * POST /api/media/admissions/upload
 * Centralized Railway B2 Upload Proxy for Admissions & Onboarding documents.
 * Validates session, ownership/guardian verification, MIME/extension/magic-bytes,
 * streams directly to B2, runs HEAD verification, and stores metadata in Firestore.
 */
export async function POST(request: NextRequest) {
  try {
    const user = await requireAuth();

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
        applicationId: String(form.get("applicationId") ?? ""),
        studentId: form.get("studentId") ? String(form.get("studentId")) : null,
        documentType: String(form.get("documentType") ?? ""),
        fileName: file.name,
        mimeType:
          String(form.get("mimeType") ?? "") ||
          file.type ||
          "application/octet-stream",
        fileSizeBytes: file.size,
        replacesDocumentId: form.get("replacesDocumentId")
          ? String(form.get("replacesDocumentId"))
          : null,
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
      const clHeader =
        request.headers.get("x-doc-file-size") ??
        request.headers.get("content-length");
      const parsedLen = clHeader ? Number(clHeader) : NaN;
      declaredLength =
        Number.isFinite(parsedLen) && parsedLen > 0 ? parsedLen : null;

      rawMeta = {
        applicationId: decodeHeader(request.headers.get("x-doc-application-id")),
        studentId: decodeHeader(request.headers.get("x-doc-student-id")) || null,
        documentType: decodeHeader(request.headers.get("x-doc-type")),
        fileName: decodeHeader(request.headers.get("x-doc-filename")),
        mimeType:
          decodeHeader(request.headers.get("x-doc-mime-type")) ||
          reqContentType.split(";")[0]?.trim() ||
          "application/octet-stream",
        fileSizeBytes: declaredLength ?? 0,
        replacesDocumentId:
          decodeHeader(request.headers.get("x-doc-replaces-id")) || null,
      };
      rawStream = request.body;
    }

    const parsed = initiateDocumentUploadSchema.safeParse(rawMeta);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid upload request" },
        { status: 400 }
      );
    }

    const { resolvedStudentId } = await assertCanUploadForApplication({
      user,
      applicationId: parsed.data.applicationId,
      studentId: parsed.data.studentId,
    });

    const { headerBytes, replayStream } = await peekStreamHeaderBytes(
      rawStream,
      16
    );
    const policy = validateProxyUploadPolicy({
      purpose: "admissions_document",
      fileName: parsed.data.fileName,
      mimeType: parsed.data.mimeType,
      fileSizeBytes: parsed.data.fileSizeBytes,
      headerBytes,
    });
    if (!policy.valid) {
      await replayStream.cancel().catch(() => undefined);
      return NextResponse.json(
        { error: policy.error ?? "Document failed upload validation" },
        { status: 400 }
      );
    }

    const db = getAdminDb();
    let version = 1;
    if (parsed.data.replacesDocumentId) {
      const prev = await getAdmissionDocumentById(parsed.data.replacesDocumentId);
      if (prev) version = (prev.version ?? 1) + 1;
    }

    const ref = db.collection(COLLECTIONS.admissionDocuments).doc();
    const storageKey = buildAdmissionDocumentStorageKey({
      applicationId: parsed.data.applicationId,
      documentId: ref.id,
      safeFileName: policy.safeFileName,
    });

    const now = nowTimestamp();
    await ref.set({
      applicationId: parsed.data.applicationId,
      studentId: resolvedStudentId,
      documentType: parsed.data.documentType,
      fileName: parsed.data.fileName,
      safeFileName: policy.safeFileName,
      mimeType: policy.normalizedMime,
      fileSizeBytes: parsed.data.fileSizeBytes,
      verifiedSizeBytes: null,
      storageKey,
      uploadStatus: "pending_upload",
      uploadExpiresAt: null,
      etag: null,
      replacesDocumentId: parsed.data.replacesDocumentId ?? null,
      version,
      status: "pending",
      reviewNotes: "",
      reviewedByUid: null,
      reviewedAt: null,
      uploadedByUid: user.uid,
      createdAt: now,
      updatedAt: now,
    });

    const uploadResult = await streamUploadToB2({
      storageKey,
      contentType: policy.normalizedMime,
      contentLength: declaredLength,
      body: replayStream,
      maxBytes: policy.maxBytes,
      signal: request.signal,
    });

    if (!uploadResult.configured) {
      await ref.update({
        uploadStatus: "upload_failed",
        updatedAt: nowTimestamp(),
      });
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
      await ref.update({
        uploadStatus: "upload_failed",
        updatedAt: nowTimestamp(),
      });
      return NextResponse.json(
        {
          error:
            uploadResult.error ??
            "Failed to upload and verify document in private storage",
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
      action: "admission.document_reviewed",
      actorUid: user.uid,
      actorRole: user.role,
      targetCollection: COLLECTIONS.admissionDocuments,
      targetId: ref.id,
      summary: `Proxy-streamed admission document (${parsed.data.documentType})`,
      metadata: {
        applicationId: parsed.data.applicationId,
        studentId: resolvedStudentId,
        verifiedSizeBytes: uploadResult.verifiedSizeBytes,
        multipart: uploadResult.multipart,
      },
    });

    const saved = (await getAdmissionDocumentById(ref.id))!;
    const { storageKey: _k, ...safeDoc } = saved;
    void _k;

    return NextResponse.json(
      {
        document: safeDoc,
        downloadUrl: `/api/media/admissions/${encodeURIComponent(safeDoc.id)}`,
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.statusCode }
      );
    }
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to proxy admission document upload",
      },
      { status: 400 }
    );
  }
}
