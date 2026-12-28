import Link from "next/link";
import { requirePermission } from "@/lib/auth/server-auth";
import { getStudentFullProgress } from "@/lib/db/repositories/competencies-progress.repository";
import { Badge, Card, EmptyState, PageHeader, StatCard } from "@/components/ui";

export default async function AdminStudentIndividualProgressPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePermission("progress:read");
  const { id } = await params;
  const data = await getStudentFullProgress(id);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <PageHeader
          eyebrow="Student Academic Progress"
          title={data.student?.fullName ?? `Student ${id}`}
          description={`Program: ${data.activeProgramId ?? "Not enrolled"} · Current Level: ${data.academicLevelId}`}
        />
        <Link href="/admin/student-progress" className="text-sm text-gold-700 hover:underline">
          ← Back to Progress Directory
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Published Average"
          value={
            data.progress.averagePercentage !== null
              ? `${data.progress.averagePercentage}%`
              : "—"
          }
          helper={`${data.progress.completedAssessmentsCount} completed / ${data.progress.pendingAssessmentsCount} pending`}
        />
        <StatCard
          label="Subjects Completed"
          value={`${data.progress.completedSubjectsCount}/${data.progress.subjects.length}`}
          helper={`${data.progress.inProgressSubjectsCount} in progress`}
        />
        <StatCard
          label="Competencies Achieved"
          value={`${data.progress.achievedCompetenciesCount}/${data.progress.totalCompetenciesCount}`}
          helper="Competent, proficient, or mastered"
        />
        <StatCard
          label="Progression Eligibility"
          value={data.progress.eligibility.status.replace(/_/g, " ")}
          helper="Requires academic director approval"
        />
      </div>

      <Card>
        <h3 className="mb-3 font-serif text-lg text-charcoal">Subject Progress</h3>
        {data.progress.subjects.length === 0 ? (
          <EmptyState
            title="No subjects mapped for current program and level"
            description="Assign subjects to the active curriculum to track per-subject progress."
          />
        ) : (
          <div className="space-y-2">
            {data.progress.subjects.map((subj) => (
              <div
                key={subj.subjectId}
                className="flex flex-wrap items-center justify-between gap-2 rounded border border-border-gray p-3"
              >
                <div>
                  <p className="text-sm font-medium text-charcoal">
                    {subj.subjectCode} — {subj.subjectName}
                  </p>
                  <p className="text-xs text-neutral-gray">
                    {subj.completedAssessments}/{subj.totalAssessments} assessments evaluated
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-charcoal">
                    {subj.averagePercentage !== null ? `${subj.averagePercentage}%` : "—"}
                  </span>
                  <Badge variant={subj.status === "completed" ? "success" : "default"}>
                    {subj.status.replace(/_/g, " ")}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card>
        <h3 className="mb-3 font-serif text-lg text-charcoal">
          Competency History ({data.competencyHistory.length})
        </h3>
        {data.competencyHistory.length === 0 ? (
          <EmptyState
            title="No competency evaluations recorded"
            description="Competency milestones will appear here once evaluated by faculty."
          />
        ) : (
          <div className="space-y-2">
            {data.competencyHistory.map((entry) => (
              <div
                key={entry.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded border border-border-gray p-3"
              >
                <div>
                  <p className="text-sm font-medium text-charcoal">{entry.competencyId}</p>
                  <p className="text-xs text-neutral-gray">{entry.evidence}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-neutral-gray">{entry.evaluatedAt.slice(0, 10)}</span>
                  <Badge variant="default">{entry.state}</Badge>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
