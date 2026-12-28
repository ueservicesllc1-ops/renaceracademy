import { NextRequest, NextResponse } from "next/server";
import {
  AuthorizationError,
  checkUserPermission,
  requireAuth,
} from "@/lib/auth/server-auth";
import {
  getAdmissionDocumentById,
  getApplicationById,
  isVerifiedGuardianForStudent,
} from "@/lib/db/repositories/admissions-lifecycle.repository";
import { getStudentByUserId } from "@/lib/db/repositories/students.repository";
import { canUserAccessAdmissionDocument } from "@/lib/storage/media-access";
import {
  checkMediaProxyRateLimit,
  proxyB2ObjectStream,
} from "@/lib/storage/b2-proxy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function handleAdmissionDocumentProxy(
  request: NextRequest,
  context: { params: Promise<{ documentId: string }> },
  method: "GET" | "HEAD"
) {
  try {
    const user = await requireAuth();

    const rate = checkMediaProxyRateLimit({
      actorUid: user.uid,
      action: "download",
    });
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Download rate limit exceeded" },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfterSeconds ?? 10) },
        }
      );
    }

    const { documentId } = await context.params;
    const doc = await getAdmissionDocumentById(documentId);
    if (!doc) {
      return NextResponse.json({ error: "Document not found" }, { status: 404 });
    }

    const canManageAdmissionsDocs = checkUserPermission(
      user,
      "admissions:documents:manage"
    );

    let callerStudentRecordId: string | null = null;
    let isVerifiedGuardian = false;

    if (!canManageAdmissionsDocs) {
      if (user.role === "student") {
        const stu = await getStudentByUserId(user.uid);
        callerStudentRecordId = stu?.id ?? null;
      } else if (user.role === "parent") {
        const targetStudentId =
          doc.studentId ??
          (await getApplicationById(doc.applicationId))?.convertedStudentId ??
          null;
        if (targetStudentId) {
          isVerifiedGuardian = await isVerifiedGuardianForStudent(
            user.uid,
            targetStudentId
          );
        }
      }
    }

    const decision = canUserAccessAdmissionDocument({
      user,
      document: doc,
      canManageAdmissionsDocs,
      callerStudentRecordId,
      isVerifiedGuardian,
    });
    if (!decision.allowed) {
      return NextResponse.json(
        { error: decision.reason ?? "Access denied" },
        { status: decision.status }
      );
    }

    const downloadFlag = request.nextUrl.searchParams.get("download") === "1";

    return proxyB2ObjectStream({
      storageKey: doc.storageKey,
      method,
      rangeHeader: request.headers.get("range"),
      fileName: doc.safeFileName || doc.fileName || "document",
      fallbackContentType: doc.mimeType || "application/octet-stream",
      disposition: downloadFlag ? "attachment" : "inline",
      signal: request.signal,
    });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.statusCode }
      );
    }
    return NextResponse.json(
      { error: "Failed to stream admission document" },
      { status: 500 }
    );
  }
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ documentId: string }> }
) {
  return handleAdmissionDocumentProxy(request, context, "GET");
}

export async function HEAD(
  request: NextRequest,
  context: { params: Promise<{ documentId: string }> }
) {
  return handleAdmissionDocumentProxy(request, context, "HEAD");
}
