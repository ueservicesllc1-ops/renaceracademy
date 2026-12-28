import Link from "next/link";
import { requirePermission } from "@/lib/auth/server-auth";
import { listAssessments } from "@/lib/db/repositories/assessments.repository";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui";

export default async function TeacherAssessmentsPage() {
  const user = await requirePermission("assessments:read");
  const assessments = await listAssessments({
    teacherId: user.role === "teacher" ? user.uid : undefined,
  });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Faculty Evaluation"
        title="My Class Assessments"
        description="Review student submissions, apply rubrics, enter constructive feedback, and publish evaluations."
      />

      {assessments.length === 0 ? (
        <EmptyState
          title="No assessments assigned"
          description="Assessments linked to your assigned classes will appear here."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {assessments.map((a) => (
            <Card key={a.id}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <Link
                    href={`/teacher/assessments/${a.id}`}
                    className="font-serif text-lg text-charcoal hover:text-gold-700 hover:underline"
                  >
                    {a.title}
                  </Link>
                  <p className="mt-1 text-xs text-neutral-gray">
                    {a.programId} · {a.academicLevelId} · {a.assessmentDate}
                  </p>
                </div>
                <Badge variant={a.status === "published" || a.status === "open" ? "success" : "default"}>
                  {a.status}
                </Badge>
              </div>
              <div className="mt-4 flex items-center justify-between text-xs text-neutral-gray">
                <span>Max {a.maxScore} · Weight {a.weight}%</span>
                <Link
                  href={`/teacher/assessments/${a.id}`}
                  className="font-medium text-gold-700 hover:underline"
                >
                  Open Evaluation Workspace →
                </Link>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
