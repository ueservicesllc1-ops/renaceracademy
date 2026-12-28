import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth/server-auth";
import { getMediaAssetById } from "@/lib/db/repositories/campus.repository";
import { getStudentByUserId } from "@/lib/db/repositories/students.repository";
import { getTeacherByUserId } from "@/lib/db/repositories/teachers.repository";
import { canUserAccessCampusMediaAsset } from "@/lib/storage/media-access";
import {
  checkMediaProxyRateLimit,
  proxyB2ObjectStream,
} from "@/lib/storage/b2-proxy";
import { handleApiError } from "@/lib/api/error-response";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function handleCampusMediaProxy(
  request: NextRequest,
  context: { params: Promise<{ assetId: string }> },
  method: "GET" | "HEAD"
) {
  try {
    const user = await requirePermission("campus_media:read");

    const rate = checkMediaProxyRateLimit({
      actorUid: user.uid,
      action: "download",
    });
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Media request rate limit exceeded" },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfterSeconds ?? 10) },
        }
      );
    }

    const { assetId } = await context.params;
    const asset = await getMediaAssetById(assetId);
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

    const downloadFlag = request.nextUrl.searchParams.get("download") === "1";

    return proxyB2ObjectStream({
      storageKey: asset.storageKey,
      method,
      rangeHeader: request.headers.get("range"),
      fileName: asset.safeFileName || asset.fileName || "media",
      fallbackContentType: asset.mimeType || "application/octet-stream",
      disposition: downloadFlag ? "attachment" : "inline",
      signal: request.signal,
    });
  } catch (error) {
    return handleApiError(error, "Failed to stream campus media");
  }
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ assetId: string }> }
) {
  return handleCampusMediaProxy(request, context, "GET");
}

export async function HEAD(
  request: NextRequest,
  context: { params: Promise<{ assetId: string }> }
) {
  return handleCampusMediaProxy(request, context, "HEAD");
}
