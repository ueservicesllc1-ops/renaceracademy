import { NextRequest, NextResponse } from "next/server";
import {
  AuthorizationError,
  checkUserPermission,
  requirePermission,
} from "@/lib/auth/server-auth";
import { updateCourseSchema } from "@/lib/db/lms-models";
import {
  getCourseById,
  listCourseAccessAssignments,
  listCourseAccessRequests,
  listCourseLessons,
  listCourseModules,
  updateCourse,
} from "@/lib/db/repositories/courses.repository";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requirePermission("courses:read");
    const { id } = await context.params;
    const course = await getCourseById(id);
    if (!course) {
      return NextResponse.json({ error: "Course not found" }, { status: 404 });
    }
    if (user.role === "teacher" && course.instructorId !== user.uid) {
      return NextResponse.json(
        { error: "You do not have access to this course" },
        { status: 403 }
      );
    }

    const [modules, lessons, accessAssignments, accessRequests] =
      await Promise.all([
        listCourseModules(id),
        listCourseLessons(id),
        listCourseAccessAssignments({ courseId: id }),
        listCourseAccessRequests({ courseId: id }),
      ]);

    return NextResponse.json({
      course,
      modules,
      lessons,
      accessAssignments,
      accessRequests,
    });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json({ error: "Failed to load course detail" }, { status: 500 });
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requirePermission("courses:write");
    const { id } = await context.params;
    const parsed = updateCourseSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid course update" },
        { status: 400 }
      );
    }

    if (
      parsed.data.status === "published" &&
      !checkUserPermission(user, "courses:publish")
    ) {
      return NextResponse.json(
        { error: "Missing required permission: courses:publish" },
        { status: 403 }
      );
    }

    const updated = await updateCourse({
      id,
      actorUid: user.uid,
      actorRole: user.role,
      updates: parsed.data,
    });

    return NextResponse.json({ item: updated });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to update course" },
      { status: 400 }
    );
  }
}
