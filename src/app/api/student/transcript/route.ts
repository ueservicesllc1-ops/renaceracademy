import { NextResponse } from "next/server";
import { AuthorizationError, requirePermission } from "@/lib/auth/server-auth";
import { getStudentByUserId } from "@/lib/db/repositories/students.repository";
import { buildStudentOfficialTranscript } from "@/lib/db/repositories/certificates.repository";
import { handleApiError } from "@/lib/api/error-response";

export async function GET() {
  try {
    const user = await requirePermission("transcripts:read_self");
    if (user.role !== "student") {
      throw new AuthorizationError("Student role required", 403);
    }
    const student = await getStudentByUserId(user.uid);
    if (!student) {
      return NextResponse.json({ transcript: null });
    }
    const transcript = await buildStudentOfficialTranscript(student.id);
    return NextResponse.json({ transcript });
  } catch (error) {
    return handleApiError(error, "Failed to generate your academic transcript");
  }
}
