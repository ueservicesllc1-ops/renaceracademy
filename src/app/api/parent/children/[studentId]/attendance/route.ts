import { NextResponse } from "next/server";
import {
  assertParentChildAccess,
  requireAuth,
} from "@/lib/auth/server-auth";
import { getStudentAttendanceWithSummary } from "@/lib/db/repositories/attendance.repository";
import { handleApiError } from "@/lib/api/error-response";

/**
 * Parent-child attendance authorization endpoint.
 * Strictly validates that `studentId` is linked to the authenticated parent account.
 */
export async function GET(
  _request: Request,
  context: { params: Promise<{ studentId: string }> }
) {
  try {
    const user = await requireAuth();
    const { studentId } = await context.params;
    await assertParentChildAccess(user, studentId);

    const data = await getStudentAttendanceWithSummary(studentId);
    return NextResponse.json(data);
  } catch (error) {
    return handleApiError(error, "Failed to load linked student attendance");
  }
}
