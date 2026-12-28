import { NextRequest, NextResponse } from "next/server";
import {
  AuthorizationError,
  checkUserPermission,
  requirePermission,
} from "@/lib/auth/server-auth";
import { evaluateSubmissionSchema } from "@/lib/db/assessment-models";
import {
  evaluateStudentAssessment,
  getAssessmentById,
} from "@/lib/db/repositories/assessments.repository";
import {
  getClassGroupById,
  listClassAssignments,
} from "@/lib/db/repositories/classes.repository";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requirePermission("assessments:evaluate");
    const { id } = await context.params;
    const parsed = evaluateSubmissionSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid evaluation payload" },
        { status: 400 }
      );
    }

    if (
      parsed.data.action === "publish" &&
      !checkUserPermission(user, "grades:publish")
    ) {
      return NextResponse.json(
        { error: "Missing required permission: grades:publish" },
        { status: 403 }
      );
    }

    const assessment = await getAssessmentById(id);
    if (!assessment) {
      return NextResponse.json({ error: "Assessment not found" }, { status: 404 });
    }

    // Teachers may only evaluate students within their assigned class/assessment scope
    if (user.role === "teacher") {
      const ownsAssessment = assessment.teacherId === user.uid;
      let ownsClass = false;
      if (assessment.classGroupId) {
        const cls = await getClassGroupById(assessment.classGroupId);
        ownsClass = Boolean(cls && cls.teacherId === user.uid);
      }
      if (!ownsAssessment && !ownsClass) {
        return NextResponse.json(
          { error: "You are not authorized to evaluate this assessment" },
          { status: 403 }
        );
      }
      if (assessment.classGroupId) {
        const roster = await listClassAssignments({
          classGroupId: assessment.classGroupId,
          studentId: parsed.data.studentId,
          activeOnly: true,
        });
        if (roster.length === 0) {
          return NextResponse.json(
            { error: "Student is not actively assigned to this class group" },
            { status: 403 }
          );
        }
      }
    }

    const outcome = await evaluateStudentAssessment({
      assessmentId: id,
      studentId: parsed.data.studentId,
      actorUid: user.uid,
      actorRole: user.role,
      action: parsed.data.action,
      rawScore: parsed.data.rawScore,
      rubricScores: parsed.data.rubricScores,
      publicFeedback: parsed.data.publicFeedback,
      privateTeacherNotes: parsed.data.privateTeacherNotes,
      returnReason: parsed.data.returnReason,
    });

    return NextResponse.json(outcome);
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to save evaluation" },
      { status: 400 }
    );
  }
}
