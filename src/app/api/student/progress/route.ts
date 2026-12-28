import { NextResponse } from "next/server";
import { AuthorizationError, requirePermission } from "@/lib/auth/server-auth";
import { getStudentFullProgress } from "@/lib/db/repositories/competencies-progress.repository";
import { listAssessmentResults } from "@/lib/db/repositories/assessments.repository";
import { sanitizeResultForStudentOrParent } from "@/lib/assessments/grading-engine";

export async function GET() {
  try {
    const user = await requirePermission("progress:read");
    const [full, results] = await Promise.all([
      getStudentFullProgress(user.uid),
      listAssessmentResults({ studentId: user.uid, status: "published" }),
    ]);

    const publishedGrades = results
      .map(sanitizeResultForStudentOrParent)
      .filter((r): r is NonNullable<typeof r> => Boolean(r));

    return NextResponse.json({
      ...full,
      publishedGrades,
    });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json({ error: "Failed to load student progress" }, { status: 500 });
  }
}
