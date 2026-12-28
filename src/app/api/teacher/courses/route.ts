import { NextResponse } from "next/server";
import { AuthorizationError, requirePermission } from "@/lib/auth/server-auth";
import { listCourses } from "@/lib/db/repositories/courses.repository";
import { listStudentCourseProgress } from "@/lib/db/repositories/lms-progress.repository";

export async function GET() {
  try {
    const user = await requirePermission("courses:read");
    const courses = await listCourses({
      instructorId: user.role === "teacher" ? user.uid : undefined,
    });
    const courseIds = new Set(courses.map((c) => c.id));
    const allProgress = await listStudentCourseProgress();
    const progress = allProgress.filter((p) => courseIds.has(p.courseId));

    return NextResponse.json({ courses, progress });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json({ error: "Failed to load teacher courses" }, { status: 500 });
  }
}
