import { NextRequest, NextResponse } from "next/server";
import {
  AuthorizationError,
  requirePermission,
} from "@/lib/auth/server-auth";
import { submitQuizAttemptSchema } from "@/lib/db/campus-models";
import {
  getCourseQuizById,
  listQuizAttempts,
  submitStudentQuizAttempt,
} from "@/lib/db/repositories/campus.repository";
import { getStudentByUserId } from "@/lib/db/repositories/students.repository";
import { sanitizeQuizForStudent } from "@/lib/lms/campus-engine";
import { handleApiError } from "@/lib/api/error-response";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requirePermission("quizzes:attempt");
    const { id } = await context.params;
    const student = await getStudentByUserId(user.uid);
    if (!student) {
      throw new AuthorizationError("Student profile not found", 403);
    }

    const quiz = await getCourseQuizById(id);
    if (!quiz || quiz.status !== "published") {
      return NextResponse.json(
        { error: "Quiz not found or not published" },
        { status: 404 }
      );
    }

    const attempts = await listQuizAttempts({
      quizId: quiz.id,
      studentId: student.id,
    });

    // Always strip answer keys before sending to student
    return NextResponse.json({
      quiz: sanitizeQuizForStudent(quiz),
      attempts,
    });
  } catch (error) {
    return handleApiError(error, "Failed to load quiz");
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requirePermission("quizzes:attempt");
    const { id } = await context.params;
    const student = await getStudentByUserId(user.uid);
    if (!student) {
      throw new AuthorizationError("Student profile not found", 403);
    }

    const parsed = submitQuizAttemptSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid quiz submission" },
        { status: 400 }
      );
    }

    const attempt = await submitStudentQuizAttempt({
      quizId: id,
      studentId: student.id,
      answers: parsed.data.answers,
    });
    return NextResponse.json({ attempt }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to submit quiz attempt");
  }
}
