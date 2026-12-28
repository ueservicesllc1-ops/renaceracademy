import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth/server-auth";
import { getMediaAssetById } from "@/lib/db/repositories/campus.repository";
import { getStudentByUserId } from "@/lib/db/repositories/students.repository";
import { getTeacherByUserId } from "@/lib/db/repositories/teachers.repository";
import { canUserAccessCampusMediaAsset } from "@/lib/storage/media-access";
import { getServerStorageEnv } from "@/lib/env";
import { handleApiError } from "@/lib/api/error-response";

/**
 * Backward-compatible campus media access endpoint.
 * Authorizes caller and returns a same-origin authenticated Railway proxy URL
 * (`/api/media/campus/[assetId]`) — never exposing direct Backblaze B2 URLs.
 */
export async function GET(request: NextRequest) {
  try {
    const user = await requirePermission("campus_media:read");
    const mediaAssetId = request.nextUrl.searchParams.get("mediaAssetId");
    if (!mediaAssetId) {
      return NextResponse.json(
        { error: "mediaAssetId query parameter is required" },
        { status: 400 }
      );
    }

    const asset = await getMediaAssetById(mediaAssetId);
    if (!asset) {
      return NextResponse.json({ error: "Media asset not found" }, { status: 404 });
    }

    let enrolledProgramIds: string[] = [];
    let assignedProgramIds: string[] = [];

    if (user.role === "student") {
      const stu = await getStudentByUserId(user.uid);
      enrolledProgramIds = stu?.academicProgramIds ?? [];
    } else if (user.role === "teacher") {
      const teacher = await getTeacherByUserId(user.uid);
      assignedProgramIds = teacher?.assignedProgramIds ?? [];
    }

    const decision = canUserAccessCampusMediaAsset({
      user,
      asset,
      enrolledProgramIds,
      assignedProgramIds,
    });
    if (!decision.allowed) {
      return NextResponse.json(
        { error: decision.reason ?? "Access denied" },
        { status: decision.status }
      );
    }

    const storage = getServerStorageEnv();
    return NextResponse.json({
      configured: storage.configured,
      proxyMode: true,
      url: storage.configured
        ? `/api/media/campus/${encodeURIComponent(asset.id)}`
        : null,
      expiresInSeconds: 0,
      mimeType: asset.mimeType,
      title: asset.title,
    });
  } catch (error) {
    return handleApiError(error, "Failed to authorize media access");
  }
}
