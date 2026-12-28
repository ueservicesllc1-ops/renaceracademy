import { NextResponse } from "next/server";
import { AuthorizationError, requireRoles } from "@/lib/auth/server-auth";
import { buildStudentAcademicDevelopmentPayload } from "@/lib/db/academic-quality.repository";
import { handleApiError } from "@/lib/api/error-response";

/**
 * GET /api/student/academic-development
 * Strictly self-only for authenticated students.
 * Parents, teachers, and administrators must use their dedicated scoped endpoints.
 * Never returns private teacher notes, draft grades, internal interventions, or peer analytics.
 */
export async function GET() {
  try {
    const user = await requireRoles(["student"]);
    if (user.role !== "student") {
      throw new AuthorizationError("Student role required", 403);
    }

    const data = await buildStudentAcademicDevelopmentPayload(user.uid);
    return NextResponse.json(data);
  } catch (error) {
    return handleApiError(error, "Failed to load student academic development");
  }
}
