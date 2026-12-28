import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth/server-auth";
import { listAuthorizedLibraryResources } from "@/lib/db/repositories/campus.repository";
import { getStudentByUserId } from "@/lib/db/repositories/students.repository";
import { getTeacherByUserId } from "@/lib/db/repositories/teachers.repository";
import { handleApiError } from "@/lib/api/error-response";

export async function GET(request: NextRequest) {
  try {
    const user = await requirePermission("library:read");
    const sp = request.nextUrl.searchParams;

    let enrolledProgramIds: string[] = [];
    let assignedProgramIds: string[] = [];

    if (user.role === "student") {
      const stu = await getStudentByUserId(user.uid);
      enrolledProgramIds = stu?.academicProgramIds ?? [];
    } else if (user.role === "teacher") {
      const teacher = await getTeacherByUserId(user.uid);
      assignedProgramIds = teacher?.assignedProgramIds ?? [];
    }

    const items = await listAuthorizedLibraryResources({
      user,
      enrolledProgramIds,
      assignedProgramIds,
      programId: sp.get("programId") || undefined,
      resourceType: sp.get("resourceType") || undefined,
      search: sp.get("search") || undefined,
    });

    return NextResponse.json({ items });
  } catch (error) {
    return handleApiError(error, "Failed to load digital music library");
  }
}
