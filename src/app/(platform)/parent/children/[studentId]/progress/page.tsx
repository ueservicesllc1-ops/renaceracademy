import {
  assertParentChildAccess,
  requirePermission,
} from "@/lib/auth/server-auth";
import { getStudentFullProgress } from "@/lib/db/repositories/competencies-progress.repository";
import { Badge, Card, EmptyState, PageHeader, StatCard } from "@/components/ui";

export default async function ParentChildProgressPage({
  params,
}: {
  params: Promise<{ studentId: string }>;
}) {
  const user = await requirePermission("progress:read");
  const { studentId } = await params;
  await assertParentChildAccess(user, studentId);

  const data = await getStudentFullProgress(studentId);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Family Portal"
        title={data.student?.fullName ? `${data.student.fullName} — Academic Progress` : "Child Academic Progress"}
        description={`Program: ${data.activeProgramId ?? "Not assigned"} · Academic Level: ${data.academicLevelId}`}
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Published Average"
          value={
            data.progress.averagePercentage !== null
              ? `${data.progress.averagePercentage}%`
              : "—"
          }
          helper={`${data.progress.completedAssessmentsCount} published evaluations`}
        />
        <StatCard
          label="Subjects Completed"
          value={`${data.progress.completedSubjectsCount}/${data.progress.subjects.length}`}
          helper={`${data.progress.inProgressSubjectsCount} in progress`}
        />
        <StatCard
          label="Competencies Achieved"
          value={`${data.progress.achievedCompetenciesCount}/${data.progress.totalCompetenciesCount}`}
          helper="Faculty-verified competencies"
        />
      </div>

      <Card>
        <h3 className="mb-3 font-serif text-lg text-charcoal">Competency Progress</h3>
        {data.progress.latestCompetencies.length === 0 ? (
          <EmptyState
            title="No competency evaluations recorded"
            description="Competency milestones will appear once recorded by the student's teacher."
          />
        ) : (
          <div className="space-y-2">
            {data.progress.latestCompetencies.map((c) => (
              <div
                key={c.competencyId}
                className="flex items-center justify-between rounded border border-border-gray p-3"
              >
                <div>
                  <p className="text-sm font-medium text-charcoal">{c.title}</p>
                  <p className="text-xs text-neutral-gray">{c.category}</p>
                </div>
                <Badge variant="default">{c.latestState.replace(/_/g, " ")}</Badge>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
