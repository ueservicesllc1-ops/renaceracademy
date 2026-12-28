import { NextRequest, NextResponse } from "next/server";
import {
  AuthorizationError,
  requirePermission,
} from "@/lib/auth/server-auth";
import {
  gradeQuizAttemptSchema,
  saveCourseQuizSchema,
} from "@/lib/db/campus-models";
import {
  gradeQuizAttemptManual,
  listCourseQuizzes,
  listQuizAttempts,
  saveCourseQuiz,
} from "@/lib/db/repositories/campus.repository";
import { getCourseById } from "@/lib/db/repositories/courses.repository";
import { isAdminRole } from "@/lib/auth/roles";
import { handleApiError } from "@/lib/api/error-response";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requirePermission("quizzes:write");
    const { id } = await context.params;
    const course = await getCourseById(id);
    if (!course) {
      return NextResponse.json({ error: "Course not found" }, { status: 404 });
    }
    if (user.role === "teacher" && course.instructorId !== user.uid) {
      throw new AuthorizationError(
        "Teachers may only view authoring data for assigned courses",
        403
      );
    }

    const [quizzes, attempts] = await Promise.all([
      listCourseQuizzes(id, false),
      listQuizAttempts({ courseId: id }),
    ]);
    return NextResponse.json({ quizzes, attempts });
  } catch (error) {
    return handleApiError(error, "Failed to load course quizzes");
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requirePermission("quizzes:write");
    const { id } = await context.params;
    const course = await getCourseById(id);
    if (!course) {
      return NextResponse.json({ error: "Course not found" }, { status: 404 });
    }
    if (!isAdminRole(user.role) && course.instructorId !== user.uid) {
      throw new AuthorizationError(
        "Only authorized admins or the assigned course instructor may author quizzes",
        403
      );
    }

    const parsed = saveCourseQuizSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid quiz payload" },
        { status: 400 }
      );
    }

    const item = await saveCourseQuiz({
      ...parsed.data,
      courseId: id,
      actorUid: user.uid,
      actorRole: user.role,
    });
    return NextResponse.json({ item }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to save quiz");
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requirePermission("quizzes:write");
    const { id } = await context.params;
    const course = await getCourseById(id);
    if (!course) {
      return NextResponse.json({ error: "Course not found" }, { status: 404 });
    }
    if (!isAdminRole(user.role) && course.instructorId !== user.uid) {
      throw new AuthorizationError("Not authorized to grade attempts for this course", 403);
    }

    const parsed = gradeQuizAttemptSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid grading payload" },
        { status: 400 }
      );
    }

    const attempt = await gradeQuizAttemptManual({
      ...parsed.data,
      actorUid: user.uid,
      actorRole: user.role,
    });
    return NextResponse.json({ attempt });
  } catch (error) {
    return handleApiError(error, "Failed to grade quiz attempt");
  }
}
