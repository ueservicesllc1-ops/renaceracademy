import { NextRequest, NextResponse } from "next/server";
import {
  AuthorizationError,
  assertParentChildAccess,
  requirePermission,
} from "@/lib/auth/server-auth";
import { getStudentFullProgress } from "@/lib/db/repositories/competencies-progress.repository";
import { listAssessmentResults } from "@/lib/db/repositories/assessments.repository";
import { sanitizeResultForStudentOrParent } from "@/lib/assessments/grading-engine";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ studentId: string }> }
) {
  try {
    const user = await requirePermission("progress:read");
    const { studentId } = await context.params;
    await assertParentChildAccess(user, studentId);

    const [full, results] = await Promise.all([
      getStudentFullProgress(studentId),
      listAssessmentResults({ studentId, status: "published" }),
    ]);

    // Strictly omit unpublished results and private teacher notes
    const publishedGrades = results
      .map(sanitizeResultForStudentOrParent)
      .filter((r): r is NonNullable<typeof r> => Boolean(r));

    return NextResponse.json({
      student: full.student,
      activeProgramId: full.activeProgramId,
      academicLevelId: full.academicLevelId,
      progress: full.progress,
      competencyHistory: full.competencyHistory,
      publishedGrades,
    });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json(
      { error: "Failed to load linked child academic records" },
      { status: 500 }
    );
  }
}
