import { NextRequest, NextResponse } from "next/server";
import { requireRoles } from "@/lib/auth/server-auth";
import { buildTeacherAcademicQualityPayload } from "@/lib/db/academic-quality.repository";
import { clampPaginationLimit } from "@/lib/quality/dto-projections";
import { handleApiError } from "@/lib/api/error-response";

/**
 * GET /api/teacher/academic-quality
 * Strictly scoped to the authenticated teacher's actively assigned classes & students.
 * Never returns institutional teacher consistency analytics or unassigned student records.
 */
export async function GET(request: NextRequest) {
  try {
    const user = await requireRoles(["teacher"]);
    const sp = request.nextUrl.searchParams;
    const classGroupId = sp.get("classGroupId") || undefined;
    const limit = clampPaginationLimit(sp.get("limit"), 40, 100);

    const payload = await buildTeacherAcademicQualityPayload({
      teacherUid: user.uid,
      classGroupId,
      limit,
    });

    return NextResponse.json(payload);
  } catch (error) {
    return handleApiError(error, "Failed to load teacher academic quality view");
  }
}
