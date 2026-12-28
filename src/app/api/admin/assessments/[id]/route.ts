import { NextRequest, NextResponse } from "next/server";
import { AuthorizationError, requirePermission } from "@/lib/auth/server-auth";
import {
  saveRubricSchema,
  updateAssessmentSchema,
} from "@/lib/db/assessment-models";
import {
  getAssessmentById,
  getRubricByAssessmentId,
  listAssessmentResults,
  listSubmissions,
  saveAssessmentRubric,
  updateAssessment,
} from "@/lib/db/repositories/assessments.repository";
import { getClassGroupById } from "@/lib/db/repositories/classes.repository";
import { isAdminRole } from "@/lib/auth/roles";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requirePermission("assessments:read");
    const { id } = await context.params;
    const assessment = await getAssessmentById(id);
    if (!assessment) {
      return NextResponse.json({ error: "Assessment not found" }, { status: 404 });
    }

    if (!isAdminRole(user.role) && user.role !== "teacher") {
      return NextResponse.json(
        { error: "Only authorized teachers and administrators may view assessment submissions" },
        { status: 403 }
      );
    }

    if (user.role === "teacher") {
      const ownsAssessment = assessment.teacherId === user.uid;
      let ownsClass = false;
      if (assessment.classGroupId) {
        const cls = await getClassGroupById(assessment.classGroupId);
        ownsClass = Boolean(cls && cls.teacherId === user.uid);
      }
      if (!ownsAssessment && !ownsClass) {
        return NextResponse.json(
          { error: "You do not have access to this assessment" },
          { status: 403 }
        );
      }
    }

    const [rubric, rawSubmissions, results] = await Promise.all([
      getRubricByAssessmentId(id),
      listSubmissions({ assessmentId: id }),
      listAssessmentResults({ assessmentId: id }),
    ]);

    // Never expose raw B2 storage keys to browser clients
    const submissions = rawSubmissions.map((s) => ({
      ...s,
      storageKey: null,
      history: (s.history ?? []).map((h) => ({ ...h, storageKey: null })),
    }));

    return NextResponse.json({ assessment, rubric, submissions, results });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json({ error: "Failed to load assessment detail" }, { status: 500 });
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requirePermission("assessments:write");
    const { id } = await context.params;
    const existing = await getAssessmentById(id);
    if (!existing) {
      return NextResponse.json({ error: "Assessment not found" }, { status: 404 });
    }
    if (user.role === "teacher" && existing.teacherId !== user.uid) {
      return NextResponse.json(
        { error: "Teachers may only update their own class assessments" },
        { status: 403 }
      );
    }

    const parsed = updateAssessmentSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid update payload" },
        { status: 400 }
      );
    }

    const updated = await updateAssessment({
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
      { error: error instanceof Error ? error.message : "Failed to update assessment" },
      { status: 400 }
    );
  }
}

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requirePermission("assessments:write");
    const { id } = await context.params;
    const existing = await getAssessmentById(id);
    if (!existing) {
      return NextResponse.json({ error: "Assessment not found" }, { status: 404 });
    }
    if (user.role === "teacher" && existing.teacherId !== user.uid) {
      return NextResponse.json(
        { error: "Teachers may only configure rubrics for their own class assessments" },
        { status: 403 }
      );
    }

    const parsed = saveRubricSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid rubric payload" },
        { status: 400 }
      );
    }

    const rubric = await saveAssessmentRubric({
      assessmentId: id,
      criteria: parsed.data.criteria,
      actorUid: user.uid,
      actorRole: user.role,
    });

    return NextResponse.json({ rubric });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to save rubric" },
      { status: 400 }
    );
  }
}
