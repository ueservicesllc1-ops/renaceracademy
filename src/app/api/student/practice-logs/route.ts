import { NextRequest, NextResponse } from "next/server";
import { AuthorizationError, requireAuth } from "@/lib/auth/server-auth";
import { createPracticeLogSchema } from "@/lib/db/academic-operations-models";
import {
  createPracticeLog,
  listPracticeLogs,
} from "@/lib/db/repositories/academic-operations.repository";
import { getStudentByUserId } from "@/lib/db/repositories/students.repository";
import { listClassAssignments } from "@/lib/db/repositories/classes.repository";
import { handleApiError } from "@/lib/api/error-response";

export async function GET() {
  try {
    const user = await requireAuth();
    if (user.role !== "student") {
      throw new AuthorizationError("Student role required", 403);
    }
    const student = await getStudentByUserId(user.uid);
    if (!student) return NextResponse.json({ items: [], assignments: [] });

    const [items, assignments] = await Promise.all([
      listPracticeLogs({ studentId: student.id }),
      listClassAssignments({ studentId: student.id, activeOnly: true }),
    ]);
    return NextResponse.json({ items, assignments });
  } catch (error) {
    return handleApiError(error, "Failed to load practice logs");
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireAuth();
    if (user.role !== "student") {
      throw new AuthorizationError("Student role required", 403);
    }
    const student = await getStudentByUserId(user.uid);
    if (!student) {
      return NextResponse.json({ error: "Student profile not found" }, { status: 404 });
    }

    const parsed = createPracticeLogSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid practice log" },
        { status: 400 }
      );
    }

    const item = await createPracticeLog({
      studentId: student.id,
      ...parsed.data,
    });
    return NextResponse.json({ item }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to record practice log");
  }
}
