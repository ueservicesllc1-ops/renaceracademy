import { NextRequest, NextResponse } from "next/server";
import { AuthorizationError, requireRoles } from "@/lib/auth/server-auth";
import {
  createStudentLearningGoalAuthorized,
  getStudentLearningGoalById,
  listStudentLearningGoals,
  updateStudentLearningGoalAuthorized,
} from "@/lib/db/academic-quality.repository";
import {
  clampPaginationLimit,
  projectLearningGoalForStudentOrParent,
  studentCreatePersonalGoalSchema,
  studentUpdatePersonalGoalSchema,
} from "@/lib/quality/dto-projections";
import {
  LEARNING_GOAL_STATUSES,
  type LearningGoalStatus,
} from "@/lib/db/academic-quality-models";
import { handleApiError } from "@/lib/api/error-response";

/**
 * GET /api/student/learning-goals
 * Student self-only. Returns student-safe DTO projections of their learning goals.
 */
export async function GET(request: NextRequest) {
  try {
    const user = await requireRoles(["student"]);
    const sp = request.nextUrl.searchParams;
    const rawStatus = sp.get("status");
    const status =
      rawStatus &&
      (LEARNING_GOAL_STATUSES as readonly string[]).includes(rawStatus)
        ? (rawStatus as LearningGoalStatus)
        : undefined;

    const limit = clampPaginationLimit(sp.get("limit"), 25, 100);
    const goals = await listStudentLearningGoals({
      studentId: user.uid,
      status,
      programId: sp.get("programId") || undefined,
      limit,
    });

    return NextResponse.json({
      items: goals.map(projectLearningGoalForStudentOrParent),
      limit,
    });
  } catch (error) {
    return handleApiError(error, "Failed to load student learning goals");
  }
}

/**
 * POST /api/student/learning-goals
 * Student self-only. Creates strictly a `student_personal` goal owned by `user.uid`.
 * Rejects any attempt to inject `origin`, `studentId`, or verification fields.
 */
export async function POST(request: NextRequest) {
  try {
    const user = await requireRoles(["student"]);
    const body = await request.json();
    const parsed = studentCreatePersonalGoalSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid learning goal payload" },
        { status: 400 }
      );
    }

    const created = await createStudentLearningGoalAuthorized({
      studentId: user.uid,
      programId: parsed.data.programId,
      academicLevelId: parsed.data.academicLevelId,
      subjectId: parsed.data.subjectId,
      competencyId: parsed.data.competencyId,
      domainType: parsed.data.domainType,
      origin: "student_personal",
      title: parsed.data.title,
      description: parsed.data.description,
      targetDate: parsed.data.targetDate,
      publicGuidance: "",
      actorUid: user.uid,
      actorRole: user.role,
    });

    return NextResponse.json(
      { item: projectLearningGoalForStudentOrParent(created) },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error, "Failed to create personal learning goal");
  }
}

/**
 * PATCH /api/student/learning-goals
 * Student self-only. May update ONLY allowlisted fields on their OWN `student_personal` goals.
 * Cannot edit teacher/leadership-assigned goals, creator attribution, or verification status.
 */
export async function PATCH(request: NextRequest) {
  try {
    const user = await requireRoles(["student"]);
    const body = await request.json();
    const parsed = studentUpdatePersonalGoalSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid learning goal update" },
        { status: 400 }
      );
    }

    const existing = await getStudentLearningGoalById(parsed.data.goalId);
    if (!existing) {
      return NextResponse.json({ error: "Learning goal not found" }, { status: 404 });
    }
    if (existing.studentId !== user.uid) {
      throw new AuthorizationError(
        "Students may only modify their own personal learning goals",
        403
      );
    }
    if (existing.origin !== "student_personal") {
      throw new AuthorizationError(
        "Teacher-assigned and leadership-assigned learning goals cannot be modified by students",
        403
      );
    }

    const updated = await updateStudentLearningGoalAuthorized({
      goalId: existing.id,
      patch: {
        title: parsed.data.title,
        description: parsed.data.description,
        targetDate: parsed.data.targetDate,
        status: parsed.data.status,
      },
      actorUid: user.uid,
      actorRole: user.role,
      isStaffVerification: false,
    });

    return NextResponse.json({
      item: projectLearningGoalForStudentOrParent(updated),
    });
  } catch (error) {
    return handleApiError(error, "Failed to update personal learning goal");
  }
}
