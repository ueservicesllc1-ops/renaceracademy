import { NextResponse } from "next/server";
import { requireRoles } from "@/lib/auth/server-auth";
import {
  listClassAssignments,
  listClassGroups,
} from "@/lib/db/repositories/classes.repository";
import {
  listAssessmentResults,
  listAssessments,
  listSubmissions,
} from "@/lib/db/repositories/assessments.repository";
import {
  classifyTeacherAssignmentState,
  type TeacherAssignmentLifecycleState,
} from "@/lib/portals/portal-unification";
import { handleApiError } from "@/lib/api/error-response";

/**
 * GET /api/teacher/assignments
 * Aggregates teacher's assigned assessments with 5-state submission/grading breakdown:
 * not_submitted | awaiting_review | reviewed | returned_for_revision | graded_published.
 */
export async function GET() {
  try {
    const user = await requireRoles(["teacher", "super_admin"]);
    const classes = await listClassGroups(
      user.role === "super_admin" ? undefined : { teacherId: user.uid }
    );
    const classIds = new Set(classes.map((c) => c.id));

    const allAssessments = await listAssessments(
      user.role === "super_admin" ? undefined : { teacherId: user.uid }
    );
    const scopedAssessments = allAssessments.filter(
      (a) =>
        a.status !== "archived" &&
        (user.role === "super_admin" ||
          a.teacherId === user.uid ||
          (a.classGroupId && classIds.has(a.classGroupId)))
    );

    const items = await Promise.all(
      scopedAssessments.map(async (assessment) => {
        const [roster, submissions, results] = await Promise.all([
          assessment.classGroupId
            ? listClassAssignments({
                classGroupId: assessment.classGroupId,
                activeOnly: true,
              })
            : Promise.resolve([]),
          listSubmissions({ assessmentId: assessment.id }),
          listAssessmentResults({ assessmentId: assessment.id }),
        ]);

        const subByStudent = new Map(submissions.map((s) => [s.studentId, s]));
        const resByStudent = new Map(results.map((r) => [r.studentId, r]));
        const studentIds = new Set<string>([
          ...roster.map((r) => r.studentId),
          ...submissions.map((s) => s.studentId),
          ...results.map((r) => r.studentId),
        ]);

        const counts: Record<TeacherAssignmentLifecycleState, number> = {
          not_submitted: 0,
          awaiting_review: 0,
          reviewed: 0,
          returned_for_revision: 0,
          graded_published: 0,
        };

        for (const sid of studentIds) {
          const state = classifyTeacherAssignmentState({
            submission: subByStudent.get(sid) ?? null,
            result: resByStudent.get(sid) ?? null,
          });
          counts[state] += 1;
        }

        return {
          id: assessment.id,
          title: assessment.title,
          assessmentType: assessment.assessmentType,
          programId: assessment.programId,
          academicLevelId: assessment.academicLevelId,
          classGroupId: assessment.classGroupId,
          status: assessment.status,
          assessmentDate: assessment.assessmentDate,
          submissionDeadline: assessment.submissionDeadline,
          totalStudents: studentIds.size,
          stateCounts: counts,
        };
      })
    );

    return NextResponse.json({ items });
  } catch (error) {
    return handleApiError(error, "Failed to load teacher assignments");
  }
}
