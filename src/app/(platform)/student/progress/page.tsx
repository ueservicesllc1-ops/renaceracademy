import { requirePermission } from "@/lib/auth/server-auth";
import { getStudentFullProgress } from "@/lib/db/repositories/competencies-progress.repository";
import { Badge, Card, EmptyState, PageHeader, StatCard } from "@/components/ui";

export default async function StudentProgressPage() {
  const user = await requirePermission("progress:read");
  const data = await getStudentFullProgress(user.uid);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Student Academics"
        title="My Academic Progress"
        description={`Program: ${data.activeProgramId ?? "Not assigned"} · Academic Level: ${data.academicLevelId}`}
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Published Average"
          value={
            data.progress.averagePercentage !== null
              ? `${data.progress.averagePercentage}%`
              : "—"
          }
          helper={`${data.progress.completedAssessmentsCount} evaluated`}
        />
        <StatCard
          label="Subjects Completed"
          value={`${data.progress.completedSubjectsCount}/${data.progress.subjects.length}`}
          helper={`${data.progress.inProgressSubjectsCount} in progress`}
        />
        <StatCard
          label="Competencies Achieved"
          value={`${data.progress.achievedCompetenciesCount}/${data.progress.totalCompetenciesCount}`}
          helper="Based on faculty evaluations"
        />
        <StatCard
          label="Level Progression"
          value={data.progress.eligibility.status.replace(/_/g, " ")}
          helper="Advancement requires academic approval"
        />
      </div>

      <Card>
        <h3 className="mb-3 font-serif text-lg text-charcoal">Competency Milestones</h3>
        {data.progress.latestCompetencies.length === 0 ? (
          <EmptyState
            title="No competencies configured for your current track"
            description="Competency benchmarks will appear once assigned to your curriculum."
          />
        ) : (
          <div className="space-y-2">
            {data.progress.latestCompetencies.map((c) => (
              <div
                key={c.competencyId}
                className="flex flex-wrap items-center justify-between gap-2 rounded border border-border-gray p-3"
              >
                <div>
                  <p className="text-sm font-medium text-charcoal">{c.title}</p>
                  <p className="text-xs text-neutral-gray">
                    {c.category} · {c.evaluationCount} evaluation(s)
                  </p>
                </div>
                <Badge
                  variant={
                    c.latestState === "mastered" ||
                    c.latestState === "proficient" ||
                    c.latestState === "competent"
                      ? "success"
                      : "default"
                  }
                >
                  {c.latestState.replace(/_/g, " ")}
                </Badge>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
