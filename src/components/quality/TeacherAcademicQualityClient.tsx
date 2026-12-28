"use client";

import * as React from "react";
import { AlertTriangle, CheckCircle2, Plus, Target } from "lucide-react";
import { useLanguage } from "@/i18n/LanguageContext";
import { getAcademicQualityCopy } from "@/i18n/academic-quality";
import type { StudentLearningOutcomesSummary } from "@/lib/quality/learning-outcomes-engine";
import type { StudentRiskAndDevelopmentReport } from "@/lib/quality/student-risk-and-development-engine";
import type { CurriculumCoverageReport } from "@/lib/quality/academic-quality-monitoring-engine";
import type { StaffLearningGoalDTO } from "@/lib/quality/dto-projections";
import type { CompetencyDomainType } from "@/lib/db/academic-models";
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  FormField,
  Input,
  LoadingState,
  PageHeader,
  Select,
  StatCard,
  Textarea,
  useNotifications,
} from "@/components/ui";

interface TeacherQualityPayload {
  assignedClasses: Array<{
    id: string;
    code: string;
    name: string;
    programId: string;
    academicLevelId: string;
    studentCount: number;
  }>;
  students: Array<{
    studentId: string;
    fullName: string;
    classGroupId: string;
    programId: string;
    academicLevelId: string;
    riskReport: StudentRiskAndDevelopmentReport;
    learningOutcomes: StudentLearningOutcomesSummary;
  }>;
  curriculumCoverage: CurriculumCoverageReport;
  learningGoals: StaffLearningGoalDTO[];
  evaluationHistorySummary: {
    totalPublished: number;
    practicalCount: number;
    theoreticalOrOtherCount: number;
  };
}

export function TeacherAcademicQualityClient() {
  const { locale } = useLanguage();
  const copy = getAcademicQualityCopy(locale);
  const { notify } = useNotifications();

  const [classGroupId, setClassGroupId] = React.useState("");
  const [data, setData] = React.useState<TeacherQualityPayload | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [selectedStudentId, setSelectedStudentId] = React.useState("");

  // Assign goal form state
  const [goalTitle, setGoalTitle] = React.useState("");
  const [goalDesc, setGoalDesc] = React.useState("");
  const [goalDomain, setGoalDomain] =
    React.useState<CompetencyDomainType>("practical");
  const [goalGuidance, setGoalGuidance] = React.useState("");
  const [goalTargetDate, setGoalTargetDate] = React.useState("");
  const [savingGoal, setSavingGoal] = React.useState(false);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = classGroupId
        ? `?classGroupId=${encodeURIComponent(classGroupId)}`
        : "";
      const res = await fetch(`/api/teacher/academic-quality${qs}`, {
        cache: "no-store",
      });
      if (res.status === 401) {
        setError(copy.common.sessionExpired);
        return;
      }
      if (res.status === 403) {
        setError(copy.common.accessDenied);
        return;
      }
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? copy.common.loadError);
      setData(json as TeacherQualityPayload);
      if (
        !selectedStudentId &&
        Array.isArray(json.students) &&
        json.students.length > 0
      ) {
        setSelectedStudentId(json.students[0].studentId);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : copy.common.loadError);
    } finally {
      setLoading(false);
    }
  }, [
    classGroupId,
    copy.common.accessDenied,
    copy.common.loadError,
    copy.common.sessionExpired,
    selectedStudentId,
  ]);

  React.useEffect(() => {
    void load();
  }, [load]);

  const selectedStudent =
    data?.students.find((s) => s.studentId === selectedStudentId) ?? null;

  async function handleAssignGoal(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedStudent) return;
    setSavingGoal(true);
    try {
      const res = await fetch("/api/teacher/learning-goals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId: selectedStudent.studentId,
          programId: selectedStudent.programId,
          academicLevelId: selectedStudent.academicLevelId,
          domainType: goalDomain,
          title: goalTitle.trim(),
          description: goalDesc.trim(),
          publicGuidance: goalGuidance.trim(),
          targetDate: goalTargetDate || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Failed to assign goal");
      setGoalTitle("");
      setGoalDesc("");
      setGoalGuidance("");
      setGoalTargetDate("");
      notify({
        title: copy.teacher.assignGoalBtn,
        message: selectedStudent.fullName,
        tone: "success",
      });
      await load();
    } catch (e) {
      notify({
        title: copy.common.loadError,
        message: e instanceof Error ? e.message : copy.common.loadError,
        tone: "error",
      });
    } finally {
      setSavingGoal(false);
    }
  }

  async function handleVerifyGoal(goalId: string) {
    try {
      const res = await fetch("/api/teacher/learning-goals", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          goalId,
          status: "achieved",
          verificationNotes: "Verified by assigned faculty based on academic evidence.",
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Verification failed");
      notify({
        title: copy.teacher.verifyGoalBtn,
        message: copy.common.goalStatus.achieved,
        tone: "success",
      });
      await load();
    } catch (e) {
      notify({
        title: copy.common.loadError,
        message: e instanceof Error ? e.message : copy.common.loadError,
        tone: "error",
      });
    }
  }

  if (loading) return <LoadingState label={copy.common.loading} />;
  if (error || !data) {
    return (
      <ErrorState
        title={copy.common.loadError}
        description={error ?? copy.common.loadError}
        onRetry={load}
      />
    );
  }

  const attentionStudents = data.students.filter(
    (s) => s.riskReport.riskLevel === "high" || s.riskReport.riskLevel === "moderate"
  );

  const selectedGoals = data.learningGoals.filter(
    (g) => g.studentId === selectedStudent?.studentId
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <PageHeader
          eyebrow={copy.teacher.eyebrow}
          title={copy.teacher.title}
          description={copy.teacher.subtitle}
        />
        <div className="w-full sm:w-64">
          <Select
            value={classGroupId}
            onChange={(e) => setClassGroupId(e.target.value)}
            options={[
              { value: "", label: `${copy.teacher.filterClassLabel}: ${copy.common.all}` },
              ...data.assignedClasses.map((c) => ({
                value: c.id,
                label: `${c.code} · ${c.name}`,
              })),
            ]}
          />
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label={copy.teacher.kpiClasses}
          value={String(data.assignedClasses.length)}
        />
        <StatCard
          label={copy.teacher.kpiStudents}
          value={String(data.students.length)}
        />
        <StatCard
          label={copy.teacher.kpiAttention}
          value={String(attentionStudents.length)}
          helper={copy.common.riskLevel.moderate}
        />
        <StatCard
          label={copy.teacher.kpiPublishedEvals}
          value={String(data.evaluationHistorySummary.totalPublished)}
          helper={`${copy.common.domains.practical}: ${data.evaluationHistorySummary.practicalCount}`}
        />
      </div>

      {/* Transparent Advisory Attention Alerts */}
      <Card>
        <div className="mb-2 flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-gold" />
          <h2 className="font-serif text-lg text-charcoal">
            {copy.teacher.attentionSectionTitle} ({attentionStudents.length})
          </h2>
        </div>
        <Alert variant="info" title={copy.common.riskLevel.moderate}>
          {copy.teacher.attentionAdvisoryNote}
        </Alert>

        <div className="mt-4">
          {attentionStudents.length === 0 ? (
            <EmptyState
              title={copy.teacher.noAttentionTitle}
              description={copy.teacher.noAttentionDesc}
            />
          ) : (
            <div className="space-y-3">
              {attentionStudents.map((s) => (
                <div
                  key={s.studentId}
                  className="rounded border border-border-gray p-4 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedStudentId(s.studentId)}
                      className="text-left text-sm font-medium text-charcoal hover:underline"
                    >
                      {s.fullName} · {s.programId} ({s.academicLevelId})
                    </button>
                    <Badge
                      variant={
                        s.riskReport.riskLevel === "high" ? "error" : "warning"
                      }
                    >
                      {copy.common.riskLevel[s.riskReport.riskLevel]}
                    </Badge>
                  </div>
                  <ul className="list-disc pl-5 text-xs text-neutral-gray space-y-1">
                    {s.riskReport.signals.map((sig, i) => (
                      <li key={`${sig.code}_${i}`}>{sig.explanation}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </div>
      </Card>

      {/* Roster + Selected Student Detail & Goal Assignment */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <h2 className="mb-3 font-serif text-base text-charcoal">
            {copy.teacher.rosterOverviewTitle}
          </h2>
          {data.students.length === 0 ? (
            <p className="text-xs text-neutral-gray">{copy.common.noData}</p>
          ) : (
            <div className="space-y-2">
              {data.students.map((s) => {
                const active = s.studentId === selectedStudentId;
                return (
                  <button
                    key={s.studentId}
                    type="button"
                    onClick={() => setSelectedStudentId(s.studentId)}
                    className={`w-full rounded border p-3 text-left transition ${
                      active
                        ? "border-gold bg-warm-ivory"
                        : "border-border-gray hover:bg-warm-ivory/50"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-charcoal">
                        {s.fullName}
                      </span>
                      <Badge
                        variant={
                          s.riskReport.riskLevel === "high"
                            ? "error"
                            : s.riskReport.riskLevel === "moderate"
                              ? "warning"
                              : s.riskReport.riskLevel === "low"
                                ? "success"
                                : "default"
                        }
                      >
                        {copy.common.riskLevel[s.riskReport.riskLevel]}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-neutral-gray">
                      Avg:{" "}
                      {s.riskReport.metrics.publishedAveragePercentage !== null
                        ? `${s.riskReport.metrics.publishedAveragePercentage}%`
                        : "—"}{" "}
                      · Comp: {s.learningOutcomes.achievedCount}/
                      {s.learningOutcomes.totalRequired}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </Card>

        <Card className="lg:col-span-2">
          <h2 className="mb-3 font-serif text-lg text-charcoal">
            {copy.teacher.studentDetailTitle}
          </h2>
          {!selectedStudent ? (
            <p className="text-xs text-neutral-gray">
              {copy.teacher.selectStudentPrompt}
            </p>
          ) : (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-gray pb-3">
                <div>
                  <p className="text-base font-medium text-charcoal">
                    {selectedStudent.fullName}
                  </p>
                  <p className="text-xs text-neutral-gray">
                    {selectedStudent.programId} · {selectedStudent.academicLevelId}
                  </p>
                </div>
                <Badge variant="gold">
                  {copy.common.domains.practical}:{" "}
                  {selectedStudent.riskReport.practicalProfile
                    .practicalAveragePercentage !== null
                    ? `${selectedStudent.riskReport.practicalProfile.practicalAveragePercentage}%`
                    : "—"}
                </Badge>
              </div>

              {/* Goals for selected student */}
              <div className="space-y-2">
                <div className="flex items-center gap-1.5 text-sm font-medium text-charcoal">
                  <Target className="h-4 w-4 text-gold" />
                  <span>
                    {copy.teacher.goalsTitle} ({selectedGoals.length})
                  </span>
                </div>
                {selectedGoals.length === 0 ? (
                  <p className="text-xs text-neutral-gray">{copy.common.noData}</p>
                ) : (
                  <div className="space-y-2">
                    {selectedGoals.map((g) => (
                      <div
                        key={g.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded border border-border-gray p-3 text-xs"
                      >
                        <div>
                          <p className="font-medium text-charcoal">{g.title}</p>
                          <p className="text-neutral-gray">
                            {copy.common.goalOrigin[g.origin]} ·{" "}
                            {copy.common.goalStatus[g.status]}
                          </p>
                        </div>
                        {g.status !== "achieved" && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleVerifyGoal(g.id)}
                            leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
                          >
                            {copy.teacher.verifyGoalBtn}
                          </Button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Assign Goal Form */}
              <form
                onSubmit={handleAssignGoal}
                className="grid gap-3 border-t border-border-gray pt-4 md:grid-cols-2"
              >
                <FormField label={copy.student.goalTitleLabel} required>
                  <Input
                    value={goalTitle}
                    onChange={(e) => setGoalTitle(e.target.value)}
                    minLength={3}
                    required
                  />
                </FormField>
                <FormField label={copy.student.goalDomainLabel}>
                  <Select
                    value={goalDomain}
                    onChange={(e) =>
                      setGoalDomain(e.target.value as CompetencyDomainType)
                    }
                    options={[
                      { value: "practical", label: copy.common.domains.practical },
                      {
                        value: "theoretical",
                        label: copy.common.domains.theoretical,
                      },
                      {
                        value: "integrated",
                        label: copy.common.domains.integrated,
                      },
                    ]}
                  />
                </FormField>
                <FormField label={copy.teacher.guidanceLabel}>
                  <Input
                    value={goalGuidance}
                    onChange={(e) => setGoalGuidance(e.target.value)}
                  />
                </FormField>
                <FormField label={copy.student.goalTargetDateLabel}>
                  <Input
                    type="date"
                    value={goalTargetDate}
                    onChange={(e) => setGoalTargetDate(e.target.value)}
                  />
                </FormField>
                <div className="md:col-span-2">
                  <FormField label={copy.student.goalDescLabel}>
                    <Textarea
                      value={goalDesc}
                      onChange={(e) => setGoalDesc(e.target.value)}
                      rows={2}
                    />
                  </FormField>
                </div>
                <div className="md:col-span-2 flex justify-end">
                  <Button
                    type="submit"
                    size="sm"
                    variant="gold"
                    disabled={savingGoal}
                    leftIcon={<Plus className="h-4 w-4" />}
                  >
                    {savingGoal ? copy.common.saving : copy.teacher.assignGoalBtn}
                  </Button>
                </div>
              </form>
            </div>
          )}
        </Card>
      </div>

      {/* Curriculum Coverage */}
      <Card>
        <h2 className="mb-3 font-serif text-lg text-charcoal">
          {copy.teacher.coverageTitle}
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label={copy.common.coverageStatus.assessed_and_completed}
            value={String(data.curriculumCoverage.summary.assessedAndCompletedUnits)}
          />
          <StatCard
            label={copy.common.coverageStatus.taught_not_assessed}
            value={String(data.curriculumCoverage.summary.taughtNotAssessedUnits)}
          />
          <StatCard
            label={copy.common.coverageStatus.not_taught}
            value={String(data.curriculumCoverage.summary.notTaughtUnits)}
          />
          <StatCard
            label={copy.common.coverageStatus.insufficient_data}
            value={String(data.curriculumCoverage.summary.insufficientDataUnits)}
          />
        </div>
      </Card>
    </div>
  );
}
