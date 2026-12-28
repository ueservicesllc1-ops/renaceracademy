import { NextRequest, NextResponse } from "next/server";
import {
  AuthorizationError,
  checkUserPermission,
  requireAuth,
} from "@/lib/auth/server-auth";
import { completeDocumentUploadSchema } from "@/lib/db/admissions-lifecycle-models";
import {
  completeAdmissionDocumentUpload,
  getAdmissionDocumentById,
} from "@/lib/db/repositories/admissions-lifecycle.repository";

/**
 * POST /api/admissions/documents/complete
 * Verifies the uploaded object in Backblaze B2 (HEAD check) before marking uploadStatus="uploaded".
 */
export async function POST(request: NextRequest) {
  try {
    const user = await requireAuth();
    const parsed = completeDocumentUploadSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Valid documentId is required" },
        { status: 400 }
      );
    }

    const existing = await getAdmissionDocumentById(parsed.data.documentId);
    if (!existing) {
      return NextResponse.json(
        { error: "Admission document record not found" },
        { status: 404 }
      );
    }

    const isAdmin = checkUserPermission(user, "admissions:documents:manage");
    if (!isAdmin && existing.uploadedByUid !== user.uid) {
      throw new AuthorizationError(
        "Only the uploader or an authorized administrator may finalize this upload",
        403
      );
    }

    const document = await completeAdmissionDocumentUpload({
      documentId: existing.id,
      actorUid: user.uid,
      actorRole: user.role,
    });

    return NextResponse.json(
      { document },
      {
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
      {
        error:
          error instanceof Error
            ? error.message
            : "Could not verify uploaded file in private storage",
      },
      { status: 422 }
    );
  }
}
