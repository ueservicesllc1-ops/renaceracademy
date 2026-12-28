import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth/server-auth";
import { getAcademicResourceById } from "@/lib/db/repositories/resources.repository";
import { getStudentByUserId } from "@/lib/db/repositories/students.repository";
import { getTeacherByUserId } from "@/lib/db/repositories/teachers.repository";
import { canUserAccessResource } from "@/lib/storage/b2-storage";
import {
  checkMediaProxyRateLimit,
  proxyB2ObjectStream,
} from "@/lib/storage/b2-proxy";
import { handleApiError } from "@/lib/api/error-response";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function handleAcademicResourceProxy(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
  method: "GET" | "HEAD"
) {
  try {
    const { id } = await context.params;
    const resource = await getAcademicResourceById(id);
    if (!resource) {
      return NextResponse.json(
        { error: "Resource not found", code: "RESOURCE_NOT_FOUND" },
        { status: 404 }
      );
    }

    const user = await getAuthenticatedUser();
    let enrolledProgramIds: string[] = [];
    let assignedProgramIds: string[] = [];

    if (user?.role === "student") {
      const stu = await getStudentByUserId(user.uid);
      enrolledProgramIds = stu?.academicProgramIds ?? [];
    } else if (user?.role === "teacher") {
      const tch = await getTeacherByUserId(user.uid);
      assignedProgramIds = tch?.assignedProgramIds ?? [];
    }

    const allowed = canUserAccessResource({
      user,
      resource,
      enrolledProgramIds,
      assignedProgramIds,
    });

    if (!allowed) {
      return NextResponse.json(
        {
          error: "You do not have permission to access this resource.",
          code: "RESOURCE_ACCESS_DENIED",
        },
        { status: user ? 403 : 401 }
      );
    }

    if (user) {
      const rate = checkMediaProxyRateLimit({
        actorUid: user.uid,
        action: "download",
      });
      if (!rate.allowed) {
        return NextResponse.json(
          { error: "Resource download rate limit exceeded" },
          {
            status: 429,
            headers: { "Retry-After": String(rate.retryAfterSeconds ?? 10) },
          }
        );
      }
    }

    if (resource.storageProvider !== "backblaze_b2" || !resource.storageKey) {
      return NextResponse.json(
        { error: "No private storage object is attached to this resource" },
        { status: 404 }
      );
    }

    const downloadFlag = request.nextUrl.searchParams.get("download") === "1";

    return proxyB2ObjectStream({
      storageKey: resource.storageKey,
      method,
      rangeHeader: request.headers.get("range"),
      fileName: resource.title || "academic-resource",
      fallbackContentType: "application/octet-stream",
      disposition: downloadFlag ? "attachment" : "inline",
      signal: request.signal,
    });
  } catch (error) {
    return handleApiError(error, "Failed to stream academic resource");
  }
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  return handleAcademicResourceProxy(request, context, "GET");
}

export async function HEAD(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  return handleAcademicResourceProxy(request, context, "HEAD");
}
