import { NextResponse } from "next/server";
import { AuthorizationError, requirePermission } from "@/lib/auth/server-auth";
import {
  listCourseAccessRequests,
  listCourses,
  resolveUserAccessMemberships,
} from "@/lib/db/repositories/courses.repository";
import {
  listStudentCourseProgress,
  listStudentLessonProgress,
} from "@/lib/db/repositories/lms-progress.repository";
import { canUserAccessCourse } from "@/lib/lms/lms-engine";

export async function GET() {
  try {
    const user = await requirePermission("courses:read");
    const [publishedCourses, memberships, courseProgress, lessonProgress, requests] =
      await Promise.all([
        listCourses({ status: "published" }),
        resolveUserAccessMemberships(user),
        listStudentCourseProgress({ studentId: user.uid }),
        listStudentLessonProgress({ studentId: user.uid, limit: 20 }),
        listCourseAccessRequests({ studentId: user.uid }),
      ]);

    const accessibleCourses = publishedCourses.filter(
      (course) =>
        canUserAccessCourse({
          user,
          course,
          ...memberships,
        }).allowed
    );

    return NextResponse.json({
      accessibleCourses,
      courseProgress,
      recentLessons: lessonProgress.slice(0, 10),
      accessRequests: requests,
    });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json({ error: "Failed to load learning dashboard" }, { status: 500 });
  }
}
