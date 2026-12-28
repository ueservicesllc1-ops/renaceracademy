import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth/server-auth";
import { updateEnrollmentStatusSchema } from "@/lib/db/models";
import {
  getEnrollmentById,
  updateEnrollmentAuthorized,
} from "@/lib/db/repositories/enrollments.repository";
import { handleApiError } from "@/lib/api/error-response";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requirePermission("enrollments:read_all");
    const { id } = await context.params;
    const enrollment = await getEnrollmentById(id);
    if (!enrollment) {
      return NextResponse.json(
        { error: "Enrollment not found", code: "ENROLLMENT_NOT_FOUND" },
        { status: 404 }
      );
    }
    return NextResponse.json({ enrollment });
  } catch (error) {
    return handleApiError(error, "Failed to load enrollment");
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requirePermission("enrollments:write");
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateEnrollmentStatusSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid enrollment update payload",
          details: parsed.error.flatten().fieldErrors,
          code: "INVALID_INPUT",
        },
        { status: 400 }
      );
    }

    const enrollment = await updateEnrollmentAuthorized({
      actorUid: actor.uid,
      actorRole: actor.role,
      enrollmentId: id,
      updates: parsed.data,
    });

    return NextResponse.json({ enrollment });
  } catch (error) {
    return handleApiError(error, "Failed to update enrollment");
  }
}
