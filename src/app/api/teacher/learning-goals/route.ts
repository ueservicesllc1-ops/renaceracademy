import { NextRequest, NextResponse } from "next/server";
import {
  AuthorizationError,
  checkUserPermission,
  requireAuth,
} from "@/lib/auth/server-auth";
import {
  createStudentLearningGoalAuthorized,
  getStudentLearningGoalById,
  resolveTeacherActiveScope,
  updateStudentLearningGoalAuthorized,
} from "@/lib/db/academic-quality.repository";
import {
  projectLearningGoalForStaff,
  teacherCreateLearningGoalSchema,
  teacherUpdateLearningGoalSchema,
} from "@/lib/quality/dto-projections";
import { handleApiError } from "@/lib/api/error-response";

async function assertCanManageStudentGoal(
  user: Awaited<ReturnType<typeof requireAuth>>,
  studentId: string
): Promise<"teacher_assigned" | "academic_leadership"> {
  if (checkUserPermission(user, "quality:interventions:manage")) {
    return "academic_leadership";
  }
  if (user.role === "teacher") {
    const scope = await resolveTeacherActiveScope(user.uid);
    if (!scope.activeStudentIds.has(studentId)) {
      throw new AuthorizationError(
        "Teachers may only manage learning goals for their currently assigned students",
        403
      );
    }
    return "teacher_assigned";
  }
  throw new AuthorizationError(
    "Only assigned teachers or academic leadership may manage student learning goals",
    403
  );
}

/**
 * POST /api/teacher/learning-goals
 * Creates a teacher-assigned or leadership-assigned learning goal for a verified student.
 */
export async function POST(request: NextRequest) {
  try {
    const user = await requireAuth();
    const parsed = teacherCreateLearningGoalSchema.safeParse(
      await request.json()
    );
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid learning goal payload" },
        { status: 400 }
      );
    }

    const origin = await assertCanManageStudentGoal(user, parsed.data.studentId);

    const created = await createStudentLearningGoalAuthorized({
      studentId: parsed.data.studentId,
      programId: parsed.data.programId,
      academicLevelId: parsed.data.academicLevelId,
      subjectId: parsed.data.subjectId,
      competencyId: parsed.data.competencyId,
      domainType: parsed.data.domainType,
      origin,
      title: parsed.data.title,
      description: parsed.data.description,
      targetDate: parsed.data.targetDate,
      publicGuidance: parsed.data.publicGuidance,
      actorUid: user.uid,
      actorRole: user.role,
    });

    return NextResponse.json(
      { item: projectLearningGoalForStaff(created) },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error, "Failed to assign student learning goal");
  }
}

/**
 * PATCH /api/teacher/learning-goals
 * Updates or formally verifies achievement of a learning goal for an authorized student.
 * Preserves creator attribution and appends to verificationHistory.
 */
export async function PATCH(request: NextRequest) {
  try {
    const user = await requireAuth();
    const parsed = teacherUpdateLearningGoalSchema.safeParse(
      await request.json()
    );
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

    await assertCanManageStudentGoal(user, existing.studentId);

    const updated = await updateStudentLearningGoalAuthorized({
      goalId: existing.id,
      patch: {
        title: parsed.data.title,
        description: parsed.data.description,
        targetDate: parsed.data.targetDate,
        status: parsed.data.status,
        publicGuidance: parsed.data.publicGuidance,
        verificationNotes: parsed.data.verificationNotes,
      },
      actorUid: user.uid,
      actorRole: user.role,
      isStaffVerification: true,
    });

    return NextResponse.json({ item: projectLearningGoalForStaff(updated) });
  } catch (error) {
    return handleApiError(error, "Failed to update student learning goal");
  }
}
