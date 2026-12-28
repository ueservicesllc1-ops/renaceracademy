"use client";

import * as React from "react";
import { Shield, SlidersHorizontal, Plus, CheckCircle2 } from "lucide-react";
import { useLanguage } from "@/i18n/LanguageContext";
import { getAcademicQualityCopy } from "@/i18n/academic-quality";
import type {
  AcademicQualityPolicyDocument,
  InterventionStatus,
  RiskSignalCode,
} from "@/lib/db/academic-quality-models";
import { OFFICIAL_ACADEMIC_LEVEL_IDS, type AcademicLevelId } from "@/lib/db/models";
import type {
  CurriculumCoverageReport,
  InstitutionalProgressionReport,
  TeacherConsistencyRow,
} from "@/lib/quality/academic-quality-monitoring-engine";
import type { RecurringDifficultyArea } from "@/lib/quality/learning-outcomes-engine";
import type { LeadershipInterventionDTO } from "@/lib/quality/dto-projections";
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

const OFFICIAL_PROGRAMS = [
  { value: "", label: "All Official Programs" },
  { value: "piano", label: "Piano & Keyboard" },
  { value: "guitar", label: "Acoustic & Electric Guitar" },
  { value: "bass", label: "Electric Bass" },
  { value: "drums", label: "Drums & Percussion" },
  { value: "vocals", label: "Singing & Vocal Technique" },
  { value: "music_production", label: "Music Production" },
];

interface DirectorOverviewPayload {
  policy: AcademicQualityPolicyDocument;
  policyIsDefault: boolean;
  teacherConsistency: TeacherConsistencyRow[];
  curriculumCoverage: CurriculumCoverageReport;
  recurringDifficulties: RecurringDifficultyArea[];
  progressionAndRetention: InstitutionalProgressionReport;
  programLevelComparisons: Array<{
    programId: string;
    academicLevelId: string;
    publishedResultsCount: number;
    averagePercentage: number | null;
    passRatePct: number | null;
  }>;
  interventionsSummary: {
    openCount: number;
    inProgressCount: number;
    monitoringCount: number;
    resolvedCount: number;
  };
}

type DirectorTab =
  | "overview"
  | "consistency"
  | "coverage"
  | "interventions"
  | "policy";

export function AcademicDirectorQualityClient({
  canManageInterventions,
  canManagePolicy,
}: {
  canManageInterventions: boolean;
  canManagePolicy: boolean;
}) {
  const { locale } = useLanguage();
  const copy = getAcademicQualityCopy(locale);
  const { notify } = useNotifications();

  const [tab, setTab] = React.useState<DirectorTab>("overview");
  const [programId, setProgramId] = React.useState("");
  const [academicLevelId, setAcademicLevelId] = React.useState("");

  const [overview, setOverview] = React.useState<DirectorOverviewPayload | null>(
    null
  );
  const [interventions, setInterventions] = React.useState<
    LeadershipInterventionDTO[]
  >([]);
  const [policyDraft, setPolicyDraft] =
    React.useState<AcademicQualityPolicyDocument | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [savingPolicy, setSavingPolicy] = React.useState(false);

  // Open intervention form
  const [intStudentId, setIntStudentId] = React.useState("");
  const [intProgramId, setIntProgramId] = React.useState("piano");
  const [intLevelId, setIntLevelId] =
    React.useState<AcademicLevelId>("beginner");
  const [intRisk, setIntRisk] = React.useState<"moderate" | "high">("moderate");
  const [intSignal, setIntSignal] = React.useState<RiskSignalCode>(
    "below_passing_average"
  );
  const [intAssignedTo, setIntAssignedTo] = React.useState("");
  const [intActionPlan, setIntActionPlan] = React.useState("");
  const [intFollowUp, setIntFollowUp] = React.useState("");
  const [intInternalNotes, setIntInternalNotes] = React.useState("");
  const [savingInt, setSavingInt] = React.useState(false);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const sp = new URLSearchParams();
      if (programId) sp.set("programId", programId);
      if (academicLevelId) sp.set("academicLevelId", academicLevelId);
      const qs = sp.toString() ? `?${sp.toString()}` : "";

      const [ovRes, intRes] = await Promise.all([
        fetch(`/api/admin/academic-quality/overview${qs}`, {
          cache: "no-store",
        }),
        canManageInterventions
          ? fetch(`/api/admin/academic-quality/interventions${qs}`, {
              cache: "no-store",
            })
          : Promise.resolve(null),
      ]);

      if (ovRes.status === 401) {
        setError(copy.common.sessionExpired);
        return;
      }
      if (ovRes.status === 403) {
        setError(copy.common.accessDenied);
        return;
      }
      const ovJson = await ovRes.json();
      if (!ovRes.ok) throw new Error(ovJson.error ?? copy.common.loadError);
      setOverview(ovJson.overview as DirectorOverviewPayload);
      setPolicyDraft(ovJson.overview.policy as AcademicQualityPolicyDocument);

      if (intRes && intRes.ok) {
        const intJson = await intRes.json();
        setInterventions(intJson.items ?? []);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : copy.common.loadError);
    } finally {
      setLoading(false);
    }
  }, [
    academicLevelId,
    canManageInterventions,
    copy.common.accessDenied,
    copy.common.loadError,
    copy.common.sessionExpired,
    programId,
  ]);

  React.useEffect(() => {
    void load();
  }, [load]);

  async function handleOpenIntervention(e: React.FormEvent) {
    e.preventDefault();
    setSavingInt(true);
    try {
      const res = await fetch("/api/admin/academic-quality/interventions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId: intStudentId.trim(),
          programId: intProgramId,
          academicLevelId: intLevelId,
          riskLevelAtOpen: intRisk,
          triggerSignals: [intSignal],
          assignedToUid: intAssignedTo.trim(),
          actionPlan: intActionPlan.trim(),
          followUpDate: intFollowUp || null,
          internalNotes: intInternalNotes.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Failed to open intervention");
      setIntStudentId("");
      setIntAssignedTo("");
      setIntActionPlan("");
      setIntFollowUp("");
      setIntInternalNotes("");
      notify({
        title: copy.director.openInterventionBtn,
        message: copy.common.interventionStatus.open,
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
      setSavingInt(false);
    }
  }

  async function handleUpdateInterventionStatus(
    interventionId: string,
    status: InterventionStatus
  ) {
    try {
      const res = await fetch("/api/admin/academic-quality/interventions", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ interventionId, status }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Update failed");
      await load();
    } catch (e) {
      notify({
        title: copy.common.loadError,
        message: e instanceof Error ? e.message : copy.common.loadError,
        tone: "error",
      });
    }
  }

  async function handleSavePolicy(e: React.FormEvent) {
    e.preventDefault();
    if (!policyDraft) return;
    if (
      policyDraft.attendanceHighRiskThresholdPct >=
      policyDraft.attendanceWarningThresholdPct
    ) {
      notify({
        title: copy.director.policyTitle,
        message:
          "High-risk attendance threshold must be strictly lower than warning threshold.",
        tone: "error",
      });
      return;
    }
    setSavingPolicy(true);
    try {
      const res = await fetch("/api/admin/academic-quality/policy", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          passingGradeFallback: policyDraft.passingGradeFallback,
          gradeDeclineAlertDeltaPct: policyDraft.gradeDeclineAlertDeltaPct,
          attendanceWarningThresholdPct:
            policyDraft.attendanceWarningThresholdPct,
          attendanceHighRiskThresholdPct:
            policyDraft.attendanceHighRiskThresholdPct,
          consecutiveAbsencesRiskThreshold:
            policyDraft.consecutiveAbsencesRiskThreshold,
          overdueAssignmentsRiskThreshold:
            policyDraft.overdueAssignmentsRiskThreshold,
          minSampleSizeForConsistency: policyDraft.minSampleSizeForConsistency,
          evaluationVarianceAlertDeltaPct:
            policyDraft.evaluationVarianceAlertDeltaPct,
          recurringDifficultyThresholdPct:
            policyDraft.recurringDifficultyThresholdPct,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Policy update failed");
      notify({
        title: copy.director.policyTitle,
        message: copy.common.save,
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
      setSavingPolicy(false);
    }
  }

  if (loading) return <LoadingState label={copy.common.loading} />;
  if (error || !overview) {
    return (
      <ErrorState
        title={copy.common.loadError}
        description={error ?? copy.common.loadError}
        onRetry={load}
      />
    );
  }

  const totalPublished = overview.programLevelComparisons.reduce(
    (s, r) => s + r.publishedResultsCount,
    0
  );

  const tabItems: Array<{ id: DirectorTab; label: string }> = [
    { id: "overview", label: copy.director.tabs.overview },
    { id: "consistency", label: copy.director.tabs.consistency },
    { id: "coverage", label: copy.director.tabs.coverage },
    { id: "interventions", label: copy.director.tabs.interventions },
    { id: "policy", label: copy.director.tabs.policy },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <PageHeader
          eyebrow={copy.director.eyebrow}
          title={copy.director.title}
          description={copy.director.subtitle}
        />
        <div className="flex flex-wrap gap-2">
          <Select
            value={programId}
            onChange={(e) => setProgramId(e.target.value)}
            options={OFFICIAL_PROGRAMS}
            className="w-48"
          />
          <Select
            value={academicLevelId}
            onChange={(e) => setAcademicLevelId(e.target.value)}
            options={[
              { value: "", label: `${copy.director.filterLevel}: ${copy.common.all}` },
              ...OFFICIAL_ACADEMIC_LEVEL_IDS.map((l) => ({ value: l, label: l })),
            ]}
            className="w-44"
          />
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-border-gray pb-3">
        {tabItems.map((t) => (
          <Button
            key={t.id}
            size="sm"
            variant={tab === t.id ? "gold" : "outline"}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </Button>
        ))}
      </div>

      {/* TAB 1: OVERVIEW */}
      {tab === "overview" && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <StatCard
              label={copy.director.kpiAssessments}
              value={String(totalPublished)}
              helper={`${copy.common.sampleSize}: ${totalPublished}`}
            />
            <StatCard
              label={copy.director.kpiMastery}
              value={`${overview.curriculumCoverage.summary.assessedCompetencies}/${overview.curriculumCoverage.summary.totalCompetencies}`}
              helper={copy.common.coverageStatus.assessed_and_completed}
            />
            <StatCard
              label={copy.director.kpiCoverage}
              value={`${overview.curriculumCoverage.summary.assessedAndCompletedUnits}/${overview.curriculumCoverage.summary.totalUnits}`}
              helper={copy.common.coverageStatus.assessed_and_completed}
            />
            <StatCard
              label={copy.director.kpiRetention}
              value={
                overview.progressionAndRetention.retention.retentionRatePct !==
                null
                  ? `${overview.progressionAndRetention.retention.retentionRatePct}%`
                  : copy.common.insufficientData
              }
              helper={`${copy.common.sampleSize}: ${overview.progressionAndRetention.retention.baselineActiveStudentsCount}`}
            />
            <StatCard
              label={copy.director.kpiProgression}
              value={
                overview.progressionAndRetention.progressionRequests
                  .approvalRateOverDecidedPct !== null
                  ? `${overview.progressionAndRetention.progressionRequests.approvalRateOverDecidedPct}%`
                  : copy.common.insufficientData
              }
              helper={`Approved: ${overview.progressionAndRetention.progressionRequests.approved} · Under Review: ${overview.progressionAndRetention.progressionRequests.underReview}`}
            />
            <StatCard
              label={copy.director.kpiInterventions}
              value={String(
                overview.interventionsSummary.openCount +
                  overview.interventionsSummary.inProgressCount +
                  overview.interventionsSummary.monitoringCount
              )}
              helper={`Resolved: ${overview.interventionsSummary.resolvedCount}`}
            />
          </div>

          <Card>
            <h2 className="mb-3 font-serif text-lg text-charcoal">
              {copy.director.programComparisonTitle}
            </h2>
            {overview.programLevelComparisons.length === 0 ? (
              <EmptyState
                title={copy.common.insufficientData}
                description={copy.common.noData}
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-border-gray text-neutral-gray uppercase">
                    <tr>
                      <th className="py-2 pr-4">{copy.director.filterProgram}</th>
                      <th className="py-2 pr-4">{copy.director.filterLevel}</th>
                      <th className="py-2 pr-4">{copy.common.sampleSize}</th>
                      <th className="py-2 pr-4">Avg %</th>
                      <th className="py-2">Pass %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-gray">
                    {overview.programLevelComparisons.map((row) => (
                      <tr key={`${row.programId}_${row.academicLevelId}`}>
                        <td className="py-2.5 pr-4 font-medium capitalize text-charcoal">
                          {row.programId.replace(/_/g, " ")}
                        </td>
                        <td className="py-2.5 pr-4 capitalize">
                          {row.academicLevelId}
                        </td>
                        <td className="py-2.5 pr-4">{row.publishedResultsCount}</td>
                        <td className="py-2.5 pr-4">
                          {row.averagePercentage !== null
                            ? `${row.averagePercentage}%`
                            : "—"}
                        </td>
                        <td className="py-2.5">
                          {row.passRatePct !== null ? `${row.passRatePct}%` : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      )}

      {/* TAB 2: TEACHER CONSISTENCY */}
      {tab === "consistency" && (
        <Card className="space-y-4">
          <h2 className="font-serif text-lg text-charcoal">
            {copy.director.consistencyTitle}
          </h2>
          <Alert variant="info" title={copy.director.tabs.consistency}>
            {copy.director.consistencyContextNote}
          </Alert>
          {overview.teacherConsistency.length === 0 ? (
            <EmptyState
              title={copy.common.insufficientData}
              description={copy.common.noData}
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border-gray text-neutral-gray uppercase">
                  <tr>
                    <th className="py-2 pr-3">Context</th>
                    <th className="py-2 pr-3">Teacher</th>
                    <th className="py-2 pr-3">{copy.common.sampleSize}</th>
                    <th className="py-2 pr-3">Mean / Median</th>
                    <th className="py-2 pr-3">Pass %</th>
                    <th className="py-2 pr-3">Turnaround (h)</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-gray">
                  {overview.teacherConsistency.map((row) => (
                    <tr key={`${row.contextKey}_${row.teacherId}`}>
                      <td className="py-2.5 pr-3 font-medium text-charcoal">
                        {row.programId} · {row.academicLevelId} ·{" "}
                        {row.assessmentType.replace(/_/g, " ")}
                      </td>
                      <td className="py-2.5 pr-3">{row.teacherId}</td>
                      <td className="py-2.5 pr-3">{row.sampleSize}</td>
                      <td className="py-2.5 pr-3">
                        {row.meanPercentage}% / {row.medianPercentage}%
                      </td>
                      <td className="py-2.5 pr-3">{row.passRatePct}%</td>
                      <td className="py-2.5 pr-3">
                        {row.avgPublicationTurnaroundHours !== null
                          ? `${row.avgPublicationTurnaroundHours}h`
                          : "—"}
                      </td>
                      <td className="py-2.5">
                        {row.insufficientSampleSize ? (
                          <Badge variant="default">
                            {copy.director.consistencyWarning}
                          </Badge>
                        ) : row.varianceAlert ? (
                          <Badge variant="warning">
                            Delta {row.deltaFromCohortMeanPct}%
                          </Badge>
                        ) : (
                          <Badge variant="success">Aligned</Badge>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {/* TAB 3: COVERAGE & HOTSPOTS */}
      {tab === "coverage" && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label={copy.common.coverageStatus.assessed_and_completed}
              value={String(
                overview.curriculumCoverage.summary.assessedAndCompletedUnits
              )}
            />
            <StatCard
              label={copy.common.coverageStatus.taught_not_assessed}
              value={String(
                overview.curriculumCoverage.summary.taughtNotAssessedUnits
              )}
            />
            <StatCard
              label={copy.common.coverageStatus.not_taught}
              value={String(overview.curriculumCoverage.summary.notTaughtUnits)}
            />
            <StatCard
              label={copy.common.coverageStatus.insufficient_data}
              value={String(
                overview.curriculumCoverage.summary.insufficientDataUnits
              )}
            />
          </div>

          <Card>
            <h2 className="mb-3 font-serif text-lg text-charcoal">
              {copy.director.hotspotsTitle} ({overview.recurringDifficulties.length})
            </h2>
            {overview.recurringDifficulties.length === 0 ? (
              <EmptyState
                title={copy.common.noData}
                description={copy.common.insufficientData}
              />
            ) : (
              <div className="space-y-2.5">
                {overview.recurringDifficulties.map((h) => (
                  <div
                    key={`${h.entityType}_${h.entityId}`}
                    className="flex flex-wrap items-center justify-between gap-2 rounded border border-border-gray p-3 text-xs"
                  >
                    <div>
                      <p className="text-sm font-medium text-charcoal">
                        {h.title}
                      </p>
                      <p className="text-neutral-gray">
                        {h.programId} · {h.academicLevelId} ·{" "}
                        {copy.common.sampleSize}: {h.evaluatedStudentsCount} (
                        {h.belowTargetStudentsCount} below target)
                      </p>
                    </div>
                    <Badge variant="warning">{h.belowTargetRatePct}% below target</Badge>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* TAB 4: INTERVENTIONS */}
      {tab === "interventions" && (
        <div className="space-y-6">
          {canManageInterventions && (
            <Card>
              <div className="mb-3 flex items-center gap-2">
                <Shield className="h-4 w-4 text-gold" />
                <h2 className="font-serif text-lg text-charcoal">
                  {copy.director.openInterventionBtn}
                </h2>
              </div>
              <form
                onSubmit={handleOpenIntervention}
                className="grid gap-3 md:grid-cols-2"
              >
                <FormField label="Student UID" required>
                  <Input
                    value={intStudentId}
                    onChange={(e) => setIntStudentId(e.target.value)}
                    required
                  />
                </FormField>
                <FormField label="Assigned Teacher / Staff UID" required>
                  <Input
                    value={intAssignedTo}
                    onChange={(e) => setIntAssignedTo(e.target.value)}
                    required
                  />
                </FormField>
                <FormField label={copy.director.filterProgram}>
                  <Select
                    value={intProgramId}
                    onChange={(e) => setIntProgramId(e.target.value)}
                    options={OFFICIAL_PROGRAMS.filter((p) => p.value)}
                  />
                </FormField>
                <FormField label={copy.director.filterLevel}>
                  <Select
                    value={intLevelId}
                    onChange={(e) =>
                      setIntLevelId(e.target.value as AcademicLevelId)
                    }
                    options={OFFICIAL_ACADEMIC_LEVEL_IDS.map((l) => ({
                      value: l,
                      label: l,
                    }))}
                  />
                </FormField>
                <FormField label="Risk Level">
                  <Select
                    value={intRisk}
                    onChange={(e) =>
                      setIntRisk(e.target.value as "moderate" | "high")
                    }
                    options={[
                      { value: "moderate", label: copy.common.riskLevel.moderate },
                      { value: "high", label: copy.common.riskLevel.high },
                    ]}
                  />
                </FormField>
                <FormField label="Trigger Signal">
                  <Select
                    value={intSignal}
                    onChange={(e) =>
                      setIntSignal(e.target.value as RiskSignalCode)
                    }
                    options={[
                      { value: "below_passing_average", label: "Below Passing Average" },
                      { value: "declining_grade_trend", label: "Declining Grade Trend" },
                      { value: "low_attendance_warning", label: "Low Attendance Warning" },
                      { value: "critical_attendance_drop", label: "Critical Attendance Drop" },
                      {
                        value: "consecutive_unexcused_absences",
                        label: "Consecutive Unexcused Absences",
                      },
                      {
                        value: "overdue_or_missing_assessments",
                        label: "Overdue / Missing Assessments",
                      },
                      {
                        value: "stalled_required_competencies",
                        label: "Stalled Required Competencies",
                      },
                    ]}
                  />
                </FormField>
                <FormField label={copy.director.followUpDateLabel}>
                  <Input
                    type="date"
                    value={intFollowUp}
                    onChange={(e) => setIntFollowUp(e.target.value)}
                  />
                </FormField>
                <div className="md:col-span-2">
                  <FormField label={copy.director.actionPlanLabel} required>
                    <Textarea
                      value={intActionPlan}
                      onChange={(e) => setIntActionPlan(e.target.value)}
                      minLength={10}
                      rows={2}
                      required
                    />
                  </FormField>
                </div>
                <div className="md:col-span-2">
                  <FormField label={copy.director.internalNotesLabel}>
                    <Textarea
                      value={intInternalNotes}
                      onChange={(e) => setIntInternalNotes(e.target.value)}
                      placeholder={copy.director.internalNotesConfidential}
                      rows={2}
                    />
                  </FormField>
                </div>
                <div className="md:col-span-2 flex justify-end">
                  <Button
                    type="submit"
                    size="sm"
                    variant="gold"
                    disabled={savingInt}
                    leftIcon={<Plus className="h-4 w-4" />}
                  >
                    {savingInt
                      ? copy.common.saving
                      : copy.director.openInterventionBtn}
                  </Button>
                </div>
              </form>
            </Card>
          )}

          <Card>
            <h2 className="mb-3 font-serif text-lg text-charcoal">
              {copy.director.interventionsTitle} ({interventions.length})
            </h2>
            {interventions.length === 0 ? (
              <EmptyState
                title={copy.common.noData}
                description={copy.director.subtitle}
              />
            ) : (
              <div className="space-y-3">
                {interventions.map((intv) => (
                  <div
                    key={intv.id}
                    className="rounded border border-border-gray p-4 text-xs space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-medium text-charcoal">
                        Student: {intv.studentId} · {intv.programId} (
                        {intv.academicLevelId})
                      </span>
                      <div className="flex items-center gap-1.5">
                        <Badge
                          variant={
                            intv.riskLevelAtOpen === "high" ? "error" : "warning"
                          }
                        >
                          {copy.common.riskLevel[intv.riskLevelAtOpen]}
                        </Badge>
                        <Badge variant="default">
                          {copy.common.interventionStatus[intv.status]}
                        </Badge>
                      </div>
                    </div>
                    <p className="text-charcoal">{intv.actionPlan}</p>
                    {intv.internalNotes && (
                      <p className="rounded bg-warm-ivory p-2 text-neutral-gray">
                        <strong>{copy.director.internalNotesLabel}:</strong>{" "}
                        {intv.internalNotes}
                      </p>
                    )}
                    {canManageInterventions &&
                      intv.status !== "resolved" &&
                      intv.status !== "closed" && (
                        <div className="flex flex-wrap gap-2 pt-1">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              handleUpdateInterventionStatus(
                                intv.id,
                                "monitoring"
                              )
                            }
                          >
                            {copy.common.interventionStatus.monitoring}
                          </Button>
                          <Button
                            size="sm"
                            variant="gold"
                            leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
                            onClick={() =>
                              handleUpdateInterventionStatus(intv.id, "resolved")
                            }
                          >
                            {copy.common.interventionStatus.resolved}
                          </Button>
                        </div>
                      )}
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* TAB 5: QUALITY POLICY */}
      {tab === "policy" && policyDraft && (
        <Card className="space-y-4">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-gold" />
            <h2 className="font-serif text-lg text-charcoal">
              {copy.director.policyTitle}
            </h2>
          </div>

          {overview.policyIsDefault && (
            <Alert variant="warning" title={copy.director.policyTitle}>
              {copy.director.policyDefaultNotice}
            </Alert>
          )}
          {!canManagePolicy && (
            <Alert variant="info" title={copy.director.policyTitle}>
              {copy.director.policyReadOnlyNotice}
            </Alert>
          )}
          {overview.policy.updatedAt && (
            <p className="text-xs text-neutral-gray">
              {copy.director.policyLastUpdated}: {overview.policy.updatedAt}
            </p>
          )}

          <form onSubmit={handleSavePolicy} className="grid gap-4 md:grid-cols-3">
            <FormField label="Passing Grade Fallback (%)">
              <Input
                type="number"
                min={50}
                max={95}
                disabled={!canManagePolicy}
                value={policyDraft.passingGradeFallback}
                onChange={(e) =>
                  setPolicyDraft({
                    ...policyDraft,
                    passingGradeFallback: Number(e.target.value),
                  })
                }
              />
            </FormField>
            <FormField label="Attendance Warning (%)">
              <Input
                type="number"
                min={50}
                max={100}
                disabled={!canManagePolicy}
                value={policyDraft.attendanceWarningThresholdPct}
                onChange={(e) =>
                  setPolicyDraft({
                    ...policyDraft,
                    attendanceWarningThresholdPct: Number(e.target.value),
                  })
                }
              />
            </FormField>
            <FormField label="Attendance High-Risk (%)">
              <Input
                type="number"
                min={20}
                max={95}
                disabled={!canManagePolicy}
                value={policyDraft.attendanceHighRiskThresholdPct}
                onChange={(e) =>
                  setPolicyDraft({
                    ...policyDraft,
                    attendanceHighRiskThresholdPct: Number(e.target.value),
                  })
                }
              />
            </FormField>
            <FormField label="Consecutive Absences Threshold">
              <Input
                type="number"
                min={1}
                max={20}
                disabled={!canManagePolicy}
                value={policyDraft.consecutiveAbsencesRiskThreshold}
                onChange={(e) =>
                  setPolicyDraft({
                    ...policyDraft,
                    consecutiveAbsencesRiskThreshold: Number(e.target.value),
                  })
                }
              />
            </FormField>
            <FormField label="Overdue Assignments Threshold">
              <Input
                type="number"
                min={1}
                max={20}
                disabled={!canManagePolicy}
                value={policyDraft.overdueAssignmentsRiskThreshold}
                onChange={(e) =>
                  setPolicyDraft({
                    ...policyDraft,
                    overdueAssignmentsRiskThreshold: Number(e.target.value),
                  })
                }
              />
            </FormField>
            <FormField label="Min Sample Size (Consistency)">
              <Input
                type="number"
                min={3}
                max={100}
                disabled={!canManagePolicy}
                value={policyDraft.minSampleSizeForConsistency}
                onChange={(e) =>
                  setPolicyDraft({
                    ...policyDraft,
                    minSampleSizeForConsistency: Number(e.target.value),
                  })
                }
              />
            </FormField>
            <FormField label="Evaluation Variance Alert Delta (%)">
              <Input
                type="number"
                min={5}
                max={50}
                disabled={!canManagePolicy}
                value={policyDraft.evaluationVarianceAlertDeltaPct}
                onChange={(e) =>
                  setPolicyDraft({
                    ...policyDraft,
                    evaluationVarianceAlertDeltaPct: Number(e.target.value),
                  })
                }
              />
            </FormField>
            <FormField label="Recurring Difficulty Threshold (%)">
              <Input
                type="number"
                min={15}
                max={90}
                disabled={!canManagePolicy}
                value={policyDraft.recurringDifficultyThresholdPct}
                onChange={(e) =>
                  setPolicyDraft({
                    ...policyDraft,
                    recurringDifficultyThresholdPct: Number(e.target.value),
                  })
                }
              />
            </FormField>
            <FormField label="Grade Decline Alert Delta (%)">
              <Input
                type="number"
                min={5}
                max={50}
                disabled={!canManagePolicy}
                value={policyDraft.gradeDeclineAlertDeltaPct}
                onChange={(e) =>
                  setPolicyDraft({
                    ...policyDraft,
                    gradeDeclineAlertDeltaPct: Number(e.target.value),
                  })
                }
              />
            </FormField>
            {canManagePolicy && (
              <div className="md:col-span-3 flex justify-end">
                <Button
                  type="submit"
                  variant="gold"
                  size="sm"
                  disabled={savingPolicy}
                >
                  {savingPolicy ? copy.common.saving : copy.common.save}
                </Button>
              </div>
            )}
          </form>
        </Card>
      )}
    </div>
  );
}
