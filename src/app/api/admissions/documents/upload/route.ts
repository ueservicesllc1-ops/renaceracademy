import { NextRequest, NextResponse } from "next/server";
import {
  AuthorizationError,
  checkUserPermission,
  requireAuth,
} from "@/lib/auth/server-auth";
import { abortDocumentUploadSchema } from "@/lib/db/admissions-lifecycle-models";
import {
  abortAdmissionDocumentUpload,
  getAdmissionDocumentById,
} from "@/lib/db/repositories/admissions-lifecycle.repository";

/**
 * DEPRECATED LEGACY ENDPOINT — POST /api/admissions/documents/upload
 *
 * Previously issued direct Backblaze B2 presigned PUT URLs for browser-to-B2 uploads.
 * Disabled to prevent legacy clients from bypassing the centralized Railway B2 Proxy.
 * All admissions and onboarding document uploads must use `POST /api/media/admissions/upload`.
 */
export async function POST() {
  try {
    await requireAuth();
    return NextResponse.json(
      {
        error:
          "Direct Backblaze B2 document uploads are deprecated. Use the centralized authenticated proxy endpoint POST /api/media/admissions/upload.",
        code: "LEGACY_DIRECT_B2_DEPRECATED",
        proxyEndpoint: "/api/media/admissions/upload",
      },
      {
        status: 410,
        headers: {
          Deprecation: "true",
          Link: '</api/media/admissions/upload>; rel="successor-version"',
        },
      }
    );
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.statusCode }
      );
    }
    return NextResponse.json(
      { error: "Legacy admissions upload endpoint is deprecated" },
      { status: 410 }
    );
  }
}

/**
 * DELETE /api/admissions/documents/upload
 * Preserved for cleaning up any historical abandoned pending_upload records
 * without exposing storage internals or B2 URLs.
 */
export async function DELETE(request: NextRequest) {
  try {
    const user = await requireAuth();
    const parsed = abortDocumentUploadSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Valid documentId is required" },
        { status: 400 }
      );
    }

    const doc = await getAdmissionDocumentById(parsed.data.documentId);
    if (!doc) {
      return NextResponse.json({ error: "Document not found" }, { status: 404 });
    }

    const isAdmin = checkUserPermission(user, "admissions:documents:manage");
    if (!isAdmin && doc.uploadedByUid !== user.uid) {
      throw new AuthorizationError("Not authorized to abort this upload", 403);
    }

    const res = await abortAdmissionDocumentUpload({
      documentId: doc.id,
      reason: parsed.data.reason,
      actorUid: user.uid,
    });
    return NextResponse.json(res, { headers: { Deprecation: "true" } });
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
          error instanceof Error ? error.message : "Failed to abort upload",
      },
      { status: 400 }
    );
  }
}
