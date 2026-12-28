import { NextRequest, NextResponse } from "next/server";
import { AuthorizationError, requirePermission } from "@/lib/auth/server-auth";
import {
  createProgressionRequestSchema,
  decideProgressionRequestSchema,
} from "@/lib/db/assessment-models";
import { listStudents } from "@/lib/db/repositories/students.repository";
import {
  createProgressionRequest,
  decideProgressionRequest,
  getStudentFullProgress,
  listProgressionRequests,
} from "@/lib/db/repositories/competencies-progress.repository";

export async function GET(request: NextRequest) {
  try {
    await requirePermission("progress:read");
    const sp = request.nextUrl.searchParams;
    const studentId = sp.get("studentId");

    if (studentId) {
      const detail = await getStudentFullProgress(studentId);
      return NextResponse.json(detail);
    }

    const [studentsPage, progressionRequests] = await Promise.all([
      listStudents({ limit: 50 }),
      listProgressionRequests(),
    ]);

    return NextResponse.json({
      students: studentsPage.items,
      progressionRequests,
    });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json({ error: "Failed to load student progress" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requirePermission("progression:review");
    const parsed = createProgressionRequestSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid progression request" },
        { status: 400 }
      );
    }

    const created = await createProgressionRequest({
      actorUid: user.uid,
      actorRole: user.role,
      studentId: parsed.data.studentId,
      programId: parsed.data.programId,
      fromAcademicLevelId: parsed.data.fromAcademicLevelId,
      toAcademicLevelId: parsed.data.toAcademicLevelId,
      curriculumVersionId: parsed.data.curriculumVersionId ?? null,
      recommendationNotes: parsed.data.recommendationNotes,
    });

    return NextResponse.json({ item: created }, { status: 201 });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to submit progression request" },
      { status: 400 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await requirePermission("progression:approve");
    const parsed = decideProgressionRequestSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid progression decision" },
        { status: 400 }
      );
    }

    const updated = await decideProgressionRequest({
      requestId: parsed.data.requestId,
      decision: parsed.data.decision,
      decisionNotes: parsed.data.decisionNotes,
      actorUid: user.uid,
      actorRole: user.role,
    });

    return NextResponse.json({ item: updated });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to decide progression request" },
      { status: 400 }
    );
  }
}
