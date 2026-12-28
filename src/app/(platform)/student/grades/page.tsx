import { requirePermission } from "@/lib/auth/server-auth";
import { listAssessmentResults } from "@/lib/db/repositories/assessments.repository";
import { sanitizeResultForStudentOrParent } from "@/lib/assessments/grading-engine";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui";

export default async function StudentGradesPage() {
  const user = await requirePermission("grades:read");
  const rawResults = await listAssessmentResults({
    studentId: user.uid,
    status: "published",
  });
  const grades = rawResults
    .map(sanitizeResultForStudentOrParent)
    .filter((r): r is NonNullable<typeof r> => Boolean(r));

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Student Academics"
        title="My Grades"
        description="Published evaluation scores, descriptive performance levels, and teacher feedback."
      />

      {grades.length === 0 ? (
        <EmptyState
          title="No published grades yet"
          description="Your grades will appear here once your teachers publish completed evaluations."
        />
      ) : (
        <div className="space-y-3">
          {grades.map((g) => (
            <Card key={g.id}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-medium text-charcoal">
                    Assessment {g.assessmentId} ({g.programId} · {g.academicLevelId})
                  </p>
                  <p className="text-xs text-neutral-gray">
                    Published {g.publishedAt?.slice(0, 10) ?? g.evaluatedAt.slice(0, 10)}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-serif text-lg text-charcoal">
                    {g.rawScore}/{g.maxScore} ({g.percentageScore}%)
                  </span>
                  <Badge variant={g.passed ? "success" : "warning"}>
                    {g.performanceLabel}
                  </Badge>
                </div>
              </div>
              {g.publicFeedback && (
                <p className="mt-3 border-t border-border-gray pt-2 text-sm text-neutral-gray">
                  {g.publicFeedback}
                </p>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
