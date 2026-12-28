import { NextRequest, NextResponse } from "next/server";
import { AuthorizationError, requireAuth } from "@/lib/auth/server-auth";
import { completeCampusMediaUploadSchema } from "@/lib/db/campus-models";
import {
  completeCampusMediaUpload,
  getMediaAssetById,
} from "@/lib/db/repositories/campus.repository";
import { isAdminRole } from "@/lib/auth/roles";
import { handleApiError } from "@/lib/api/error-response";

export async function POST(request: NextRequest) {
  try {
    const user = await requireAuth();
    const parsed = completeCampusMediaUploadSchema.safeParse(
      await request.json()
    );
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Valid mediaAssetId is required" },
        { status: 400 }
      );
    }

    const existing = await getMediaAssetById(parsed.data.mediaAssetId);
    if (!existing) {
      return NextResponse.json(
        { error: "Media asset not found" },
        { status: 404 }
      );
    }

    if (!isAdminRole(user.role) && existing.uploadedByUid !== user.uid) {
      throw new AuthorizationError(
        "Only the uploader or an authorized administrator may finalize this upload",
        403
      );
    }

    const asset = await completeCampusMediaUpload({
      mediaAssetId: existing.id,
      actorUid: user.uid,
      actorRole: user.role,
    });
    return NextResponse.json(
      { asset },
      {
        headers: {
          Deprecation: "true",
          Link: '</api/media/campus/upload>; rel="successor-version"',
        },
      }
    );
  } catch (error) {
    return handleApiError(error, "Failed to verify campus media upload");
  }
}
