import { NextRequest, NextResponse } from "next/server";
import {
  AuthorizationError,
  assertTeacherStudentAccess,
  requirePermission,
} from "@/lib/auth/server-auth";
import { recordCompetencyEvaluationSchema } from "@/lib/db/assessment-models";
import type { AcademicLevelId } from "@/lib/db/models";
import { listCompetencies } from "@/lib/db/repositories/resources.repository";
import {
  listCompetencyProgress,
  recordCompetencyEvaluation,
} from "@/lib/db/repositories/competencies-progress.repository";

export async function GET(request: NextRequest) {
  try {
    await requirePermission("competencies:read");
    const sp = request.nextUrl.searchParams;
    const [definitions, evaluations] = await Promise.all([
      listCompetencies({
        programId: sp.get("programId") || undefined,
        academicLevelId: (sp.get("academicLevelId") as AcademicLevelId) || undefined,
      }),
      listCompetencyProgress({
        studentId: sp.get("studentId") || undefined,
        programId: sp.get("programId") || undefined,
        academicLevelId: (sp.get("academicLevelId") as AcademicLevelId) || undefined,
      }),
    ]);

    return NextResponse.json({ definitions, evaluations });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json({ error: "Failed to load competencies" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requirePermission("competencies:evaluate");
    const parsed = recordCompetencyEvaluationSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid competency evaluation" },
        { status: 400 }
      );
    }

    if (user.role === "teacher") {
      await assertTeacherStudentAccess(user, parsed.data.studentId);
    }

    const created = await recordCompetencyEvaluation({
      actorUid: user.uid,
      actorRole: user.role,
      studentId: parsed.data.studentId,
      programId: parsed.data.programId,
      academicLevelId: parsed.data.academicLevelId,
      curriculumVersionId: parsed.data.curriculumVersionId ?? null,
      subjectId: parsed.data.subjectId ?? null,
      competencyId: parsed.data.competencyId,
      assessmentId: parsed.data.assessmentId ?? null,
      state: parsed.data.state,
      evidence: parsed.data.evidence,
      feedback: parsed.data.feedback,
    });

    return NextResponse.json({ item: created }, { status: 201 });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to record competency evaluation" },
      { status: 400 }
    );
  }
}
