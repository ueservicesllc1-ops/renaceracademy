import { NextRequest, NextResponse } from "next/server";
import { AuthorizationError, requirePermission } from "@/lib/auth/server-auth";
import { createAssessmentSchema } from "@/lib/db/assessment-models";
import {
  createAssessment,
  listAssessments,
} from "@/lib/db/repositories/assessments.repository";
import { listClassGroups } from "@/lib/db/repositories/classes.repository";

export async function GET(request: NextRequest) {
  try {
    const user = await requirePermission("assessments:read");
    const sp = request.nextUrl.searchParams;

    // Teachers are strictly scoped to their own assigned classes/assessments
    const teacherId =
      user.role === "teacher" ? user.uid : sp.get("teacherId") || undefined;

    const items = await listAssessments({
      programId: sp.get("programId") || undefined,
      academicLevelId: sp.get("academicLevelId") || undefined,
      subjectId: sp.get("subjectId") || undefined,
      classGroupId: sp.get("classGroupId") || undefined,
      teacherId,
      status: sp.get("status") || undefined,
    });

    return NextResponse.json({ items });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json({ error: "Failed to load assessments" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requirePermission("assessments:write");
    const parsed = createAssessmentSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid assessment payload" },
        { status: 400 }
      );
    }

    const input = parsed.data;

    // Teachers may only create assessments for classes explicitly assigned to them
    if (user.role === "teacher") {
      if (!input.classGroupId) {
        return NextResponse.json(
          { error: "Teachers must associate an assessment with an assigned class group" },
          { status: 403 }
        );
      }
      const teacherClasses = await listClassGroups({ teacherId: user.uid });
      if (!teacherClasses.some((c) => c.id === input.classGroupId)) {
        return NextResponse.json(
          { error: "You are not assigned to this class group" },
          { status: 403 }
        );
      }
    }

    const created = await createAssessment({
      actorUid: user.uid,
      actorRole: user.role,
      input: {
        title: input.title,
        description: input.description,
        assessmentType: input.assessmentType,
        programId: input.programId,
        academicLevelId: input.academicLevelId,
        curriculumVersionId: input.curriculumVersionId ?? null,
        subjectId: input.subjectId,
        unitId: input.unitId ?? null,
        topicId: input.topicId ?? null,
        classGroupId: input.classGroupId ?? null,
        teacherId: user.role === "teacher" ? user.uid : input.teacherId ?? null,
        competencyIds: input.competencyIds,
        evaluationInstructions: input.evaluationInstructions,
        maxScore: input.maxScore,
        passingScore: input.passingScore,
        weight: input.weight,
        assessmentDate: input.assessmentDate,
        submissionDeadline: input.submissionDeadline ?? null,
        status: input.status,
        isInstitutionalTemplate:
          user.role === "teacher" ? false : input.isInstitutionalTemplate,
      },
    });

    return NextResponse.json({ item: created }, { status: 201 });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to create assessment" },
      { status: 400 }
    );
  }
}
