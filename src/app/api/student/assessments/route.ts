import { NextResponse } from "next/server";
import { AuthorizationError, requirePermission } from "@/lib/auth/server-auth";
import { listClassAssignments } from "@/lib/db/repositories/classes.repository";
import {
  listAssessmentResults,
  listAssessments,
  listSubmissions,
} from "@/lib/db/repositories/assessments.repository";
import { sanitizeResultForStudentOrParent } from "@/lib/assessments/grading-engine";

export async function GET() {
  try {
    const user = await requirePermission("assessments:read");
    const assignments = await listClassAssignments({
      studentId: user.uid,
      activeOnly: true,
    });
    const classIds = new Set(assignments.map((a) => a.classGroupId));

    const [allAssessments, submissions, results] = await Promise.all([
      listAssessments({ limit: 200 }),
      listSubmissions({ studentId: user.uid }),
      listAssessmentResults({ studentId: user.uid, status: "published" }),
    ]);

    const visibleAssessments = allAssessments.filter(
      (a) =>
        a.status !== "draft" &&
        a.status !== "archived" &&
        (!a.classGroupId || classIds.has(a.classGroupId))
    );

    const publishedResults = results
      .map(sanitizeResultForStudentOrParent)
      .filter((r): r is NonNullable<typeof r> => Boolean(r));

    return NextResponse.json({
      assessments: visibleAssessments,
      submissions,
      publishedResults,
    });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json({ error: "Failed to load student assessments" }, { status: 500 });
  }
}
