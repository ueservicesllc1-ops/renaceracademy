import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth/server-auth";
import { getAcademicResourceById } from "@/lib/db/repositories/resources.repository";
import { getStudentByUserId } from "@/lib/db/repositories/students.repository";
import { getTeacherByUserId } from "@/lib/db/repositories/teachers.repository";
import { canUserAccessResource } from "@/lib/storage/b2-storage";
import { getServerStorageEnv } from "@/lib/env";
import { handleApiError } from "@/lib/api/error-response";

/**
 * Authorized server-side resource access endpoint.
 * Private Backblaze B2 objects are delivered exclusively through our same-origin
 * authenticated Railway streaming proxy (`/api/media/academic-resources/[id]`).
 */
export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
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

    if (resource.storageProvider === "external_link") {
      return NextResponse.json({
        accessMode: "external_link",
        url: resource.externalUrl,
      });
    }

    if (!resource.storageKey) {
      return NextResponse.json(
        {
          error: "No storage object key has been uploaded for this resource yet.",
          code: "STORAGE_OBJECT_PENDING",
        },
        { status: 404 }
      );
    }

    const storage = getServerStorageEnv();

    return NextResponse.json({
      accessMode: "proxy_stream",
      configured: storage.configured,
      url: storage.configured
        ? `/api/media/academic-resources/${encodeURIComponent(resource.id)}`
        : null,
      expiresInSeconds: 0,
    });
  } catch (error) {
    return handleApiError(error, "Failed to resolve resource access");
  }
}
