import Link from "next/link";
import { requirePermission } from "@/lib/auth/server-auth";
import { listClassAssignments } from "@/lib/db/repositories/classes.repository";
import {
  listAssessmentResults,
  listAssessments,
  listSubmissions,
} from "@/lib/db/repositories/assessments.repository";
import { sanitizeResultForStudentOrParent } from "@/lib/assessments/grading-engine";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui";

export default async function StudentAssessmentsPage() {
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

  const visible = allAssessments.filter(
    (a) =>
      a.status !== "draft" &&
      a.status !== "archived" &&
      (!a.classGroupId || classIds.has(a.classGroupId))
  );
  const subMap = new Map(submissions.map((s) => [s.assessmentId, s]));
  const resMap = new Map(
    results
      .map(sanitizeResultForStudentOrParent)
      .filter((r): r is NonNullable<typeof r> => Boolean(r))
      .map((r) => [r.assessmentId, r])
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Student Academics"
        title="My Assessments"
        description="View assigned evaluations, submit written or recorded work, and review published teacher feedback."
      />

      {visible.length === 0 ? (
        <EmptyState
          title="No assessments assigned yet"
          description="Upcoming assessments for your enrolled classes will appear here."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {visible.map((a) => {
            const sub = subMap.get(a.id);
            const res = resMap.get(a.id);
            return (
              <Card key={a.id}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <Link
                      href={`/student/assessments/${a.id}`}
                      className="font-serif text-lg text-charcoal hover:text-gold-700 hover:underline"
                    >
                      {a.title}
                    </Link>
                    <p className="mt-1 text-xs text-neutral-gray">
                      {a.assessmentType.replace(/_/g, " ")} · Due {a.submissionDeadline ?? a.assessmentDate}
                    </p>
                  </div>
                  <Badge variant={res ? "success" : sub ? "warning" : "default"}>
                    {res ? `${res.percentageScore}%` : sub?.status.replace(/_/g, " ") ?? "not started"}
                  </Badge>
                </div>
                <div className="mt-4 flex justify-end">
                  <Link
                    href={`/student/assessments/${a.id}`}
                    className="text-xs font-medium text-gold-700 hover:underline"
                  >
                    Open Assessment →
                  </Link>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
