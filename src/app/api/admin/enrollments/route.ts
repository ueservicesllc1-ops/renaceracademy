import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth/server-auth";
import {
  createEnrollmentSchema,
  type EnrollmentStatus,
} from "@/lib/db/models";
import {
  createPendingEnrollment,
  listEnrollments,
} from "@/lib/db/repositories/enrollments.repository";
import { handleApiError } from "@/lib/api/error-response";

export async function GET(request: Request) {
  try {
    await requirePermission("enrollments:read_all");
    const { searchParams } = new URL(request.url);
    const result = await listEnrollments({
      studentId: searchParams.get("studentId") || undefined,
      programId: searchParams.get("programId") || undefined,
      status: (searchParams.get("status") as EnrollmentStatus) || undefined,
      limit: Number(searchParams.get("limit") || "20"),
      startAfterId: searchParams.get("cursor") || undefined,
    });
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error, "Failed to list enrollments");
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requirePermission("enrollments:write");
    const body = await request.json();
    const parsed = createEnrollmentSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid enrollment payload",
          details: parsed.error.flatten().fieldErrors,
          code: "INVALID_INPUT",
        },
        { status: 400 }
      );
    }

    const enrollment = await createPendingEnrollment({
      actorUid: actor.uid,
      actorRole: actor.role,
      studentId: parsed.data.studentId,
      programId: parsed.data.programId,
      academicLevelId: parsed.data.academicLevelId,
      modality: parsed.data.modality,
      academicPeriodId: parsed.data.academicPeriodId ?? null,
      enrollmentStatus: parsed.data.enrollmentStatus,
      notes: parsed.data.notes,
    });

    return NextResponse.json({ enrollment }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to create enrollment");
  }
}
