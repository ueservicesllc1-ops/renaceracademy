"use client";

import * as React from "react";
import Link from "next/link";
import { Award, BookOpen, CheckCircle2, Clock, Music, Target } from "lucide-react";
import { useLanguage } from "@/i18n/LanguageContext";
import { getAcademicQualityCopy } from "@/i18n/academic-quality";
import type { StudentLearningOutcomesSummary } from "@/lib/quality/learning-outcomes-engine";
import type { StudentRiskAndDevelopmentReport } from "@/lib/quality/student-risk-and-development-engine";
import type {
  StudentLearningGoalDTO,
  StudentPublishedFeedbackDTO,
} from "@/lib/quality/dto-projections";
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  ProgressBar,
  StatCard,
} from "@/components/ui";

export interface StudentAcademicDevelopmentResponse {
  programId: string | null;
  academicLevelId: string;
  learningOutcomes: StudentLearningOutcomesSummary;
  development: Omit<StudentRiskAndDevelopmentReport, "signals" | "riskLevel">;
  publishedFeedback: StudentPublishedFeedbackDTO[];
  pendingActivities: Array<{
    assessmentId: string;
    title: string;
    assessmentType: string;
    submissionDeadline: string | null;
    assessmentDate: string;
  }>;
  learningGoals: StudentLearningGoalDTO[];
}

export function StudentAcademicExcellenceClient() {
  const { locale } = useLanguage();
  const copy = getAcademicQualityCopy(locale);

  const [data, setData] =
    React.useState<StudentAcademicDevelopmentResponse | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/student/academic-development", {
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
      if (!res.ok) {
        throw new Error(json.error ?? copy.common.loadError);
      }
      setData(json as StudentAcademicDevelopmentResponse);
    } catch (e) {
      setError(e instanceof Error ? e.message : copy.common.loadError);
    } finally {
      setLoading(false);
    }
  }, [copy.common.accessDenied, copy.common.loadError, copy.common.sessionExpired]);

  React.useEffect(() => {
    void load();
  }, [load]);

  if (loading) {
    return <LoadingState label={copy.common.loading} />;
  }

  if (error || !data) {
    return (
      <ErrorState
        title={copy.common.loadError}
        description={error ?? copy.common.loadError}
        onRetry={load}
      />
    );
  }

  const { learningOutcomes, development, publishedFeedback, pendingActivities, learningGoals } =
    data;
  const domains = ["theoretical", "practical", "integrated"] as const;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <PageHeader
          eyebrow={copy.student.eyebrow}
          title={copy.student.progressTitle}
          description={`${copy.student.progressSubtitle} (${data.programId ?? "—"} · ${data.academicLevelId})`}
        />
        <Link href="/student/learning-goals">
          <Button variant="gold" size="sm" leftIcon={<Target className="h-4 w-4" />}>
            {copy.student.manageGoalsCta}
          </Button>
        </Link>
      </div>

      {/* KPI Summary */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label={copy.student.kpiPublishedAvg}
          value={
            development.metrics.publishedAveragePercentage !== null
              ? `${development.metrics.publishedAveragePercentage}%`
              : "—"
          }
          helper={`${copy.common.sampleSize}: ${development.metrics.publishedResultsCount}`}
        />
        <StatCard
          label={copy.student.kpiAchievedComp}
          value={`${learningOutcomes.achievedCount}/${learningOutcomes.totalRequired}`}
          helper={copy.common.outcomeStatus.achieved}
        />
        <StatCard
          label={copy.student.kpiBelowTarget}
          value={String(learningOutcomes.evaluatedBelowTargetCount)}
          helper={copy.common.outcomeStatus.evaluated_below_target}
        />
        <StatCard
          label={copy.student.kpiUnevaluated}
          value={String(learningOutcomes.unevaluatedCount)}
          helper={copy.common.outcomeStatus.unevaluated}
        />
      </div>

      {learningOutcomes.unevaluatedCount > 0 && (
        <Alert variant="info" title={copy.student.kpiUnevaluated}>
          {copy.student.unevaluatedNote}
        </Alert>
      )}

      {/* Competency Mastery by Domain */}
      <Card>
        <div className="mb-4 flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-gold" />
          <h2 className="font-serif text-lg text-charcoal">
            {copy.student.domainSectionTitle}
          </h2>
        </div>

        {learningOutcomes.totalRequired === 0 ? (
          <EmptyState
            title={copy.student.emptyDevelopmentTitle}
            description={copy.student.emptyDevelopmentDesc}
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-3">
            {domains.map((dom) => {
              const s = learningOutcomes.byDomain[dom];
              const pct = s.overallTargetCompletionPct ?? 0;
              return (
                <div
                  key={dom}
                  className="rounded border border-border-gray bg-warm-ivory/40 p-4 space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-charcoal">
                      {copy.common.domains[dom]}
                    </span>
                    <span className="text-xs text-neutral-gray">
                      {s.achievedCount}/{s.totalCompetencies}
                    </span>
                  </div>
                  <ProgressBar value={pct} />
                  <div className="flex flex-wrap gap-1.5 text-[11px]">
                    <Badge variant="success">
                      {copy.common.outcomeStatus.achieved}: {s.achievedCount}
                    </Badge>
                    <Badge variant="warning">
                      {copy.common.outcomeStatus.evaluated_below_target}:{" "}
                      {s.evaluatedBelowTargetCount}
                    </Badge>
                    <Badge variant="default">
                      {copy.common.outcomeStatus.unevaluated}: {s.unevaluatedCount}
                    </Badge>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Competency Matrix & Evolution */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="mb-3 font-serif text-lg text-charcoal">
            {copy.student.competencyMatrixTitle}
          </h2>
          {learningOutcomes.items.length === 0 ? (
            <EmptyState
              title={copy.common.noData}
              description={copy.student.emptyDevelopmentDesc}
            />
          ) : (
            <div className="space-y-2.5">
              {learningOutcomes.items.map((item) => (
                <div
                  key={item.competencyId}
                  className="flex flex-wrap items-center justify-between gap-2 rounded border border-border-gray p-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-charcoal">
                      {item.title}
                    </p>
                    <p className="text-xs text-neutral-gray">
                      {copy.common.domains[item.domainType]} ·{" "}
                      {item.linkedPublishedAveragePct !== null
                        ? `${item.linkedPublishedAveragePct}%`
                        : copy.common.outcomeStatus.unevaluated}
                    </p>
                  </div>
                  <Badge
                    variant={
                      item.status === "achieved"
                        ? "success"
                        : item.status === "evaluated_below_target"
                          ? "warning"
                          : "default"
                    }
                  >
                    {copy.common.outcomeStatus[item.status]}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Practical Musical Development */}
        <Card>
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Music className="h-4 w-4 text-gold" />
              <h2 className="font-serif text-lg text-charcoal">
                {copy.student.practicalProfileTitle}
              </h2>
            </div>
            {development.practicalProfile.practicalAveragePercentage !== null && (
              <Badge variant="gold">
                {development.practicalProfile.practicalAveragePercentage}%
              </Badge>
            )}
          </div>
          <p className="mb-3 text-xs text-neutral-gray">
            {copy.student.practicalSubtitle}
          </p>

          {development.practicalProfile.rubricDimensions.length === 0 ? (
            <EmptyState
              title={copy.common.noData}
              description={copy.student.emptyDevelopmentDesc}
            />
          ) : (
            <div className="space-y-2.5">
              {development.practicalProfile.rubricDimensions.map((dim) => (
                <div
                  key={dim.criterionId}
                  className="rounded border border-border-gray p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium capitalize text-charcoal">
                      {dim.criterionId.replace(/[_-]+/g, " ")}
                    </span>
                    <Badge variant="gold">{dim.latestLevel}</Badge>
                  </div>
                  <p className="mt-1 text-xs text-neutral-gray">
                    {copy.common.sampleSize}: {dim.evaluationsCount} · Avg:{" "}
                    {dim.averagePointsAwarded}
                    {dim.latestComment ? ` — ${dim.latestComment}` : ""}
                  </p>
                </div>
              ))}
            </div>
          )}

          {/* Student-declared practice summary clearly separated as advisory */}
          <div className="mt-4 rounded border border-border-gray bg-warm-ivory/60 p-3 text-xs text-neutral-gray">
            <span className="font-medium text-charcoal">
              {copy.student.practiceAdvisoryBadge}:
            </span>{" "}
            {development.practicalProfile.studentDeclaredPractice.logsCount} log(s) ·{" "}
            {development.practicalProfile.studentDeclaredPractice.totalMinutes} min
          </div>
        </Card>
      </div>

      {/* Published Feedback, Pending Activities & Recommendations */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <h2 className="mb-3 font-serif text-base text-charcoal">
            {copy.student.publishedFeedbackTitle}
          </h2>
          {publishedFeedback.length === 0 ? (
            <p className="text-xs text-neutral-gray">{copy.common.noData}</p>
          ) : (
            <div className="space-y-2.5">
              {publishedFeedback.slice(0, 6).map((fb) => (
                <div
                  key={`${fb.assessmentId}_${fb.evaluatedAt}`}
                  className="rounded border border-border-gray p-3 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-charcoal">
                      {fb.percentageScore}% · {fb.performanceLabel}
                    </span>
                    <Badge variant={fb.passed ? "success" : "warning"}>
                      {fb.passed ? "Pass" : "Review"}
                    </Badge>
                  </div>
                  {fb.publicFeedback && (
                    <p className="mt-1 text-neutral-gray">{fb.publicFeedback}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card>
          <div className="mb-3 flex items-center gap-2">
            <Clock className="h-4 w-4 text-gold" />
            <h2 className="font-serif text-base text-charcoal">
              {copy.student.pendingActivitiesTitle}
            </h2>
          </div>
          {pendingActivities.length === 0 ? (
            <p className="text-xs text-neutral-gray">{copy.common.noData}</p>
          ) : (
            <div className="space-y-2">
              {pendingActivities.slice(0, 6).map((act) => (
                <Link
                  key={act.assessmentId}
                  href={`/student/assessments/${act.assessmentId}`}
                  className="block rounded border border-border-gray p-3 hover:bg-warm-ivory/60"
                >
                  <p className="text-sm font-medium text-charcoal">{act.title}</p>
                  <p className="text-xs text-neutral-gray">
                    {act.assessmentType.replace(/_/g, " ")} ·{" "}
                    {act.submissionDeadline ?? act.assessmentDate}
                  </p>
                </Link>
              ))}
            </div>
          )}
        </Card>

        <Card>
          <div className="mb-3 flex items-center gap-2">
            <Award className="h-4 w-4 text-gold" />
            <h2 className="font-serif text-base text-charcoal">
              {copy.student.recommendationsTitle}
            </h2>
          </div>
          {development.recommendations.length === 0 ? (
            <p className="text-xs text-neutral-gray">{copy.common.noData}</p>
          ) : (
            <div className="space-y-2">
              {development.recommendations.map((rec, i) => (
                <div
                  key={`${rec.category}_${i}`}
                  className="rounded border border-border-gray p-3 text-xs"
                >
                  <p className="font-medium text-charcoal">{rec.title}</p>
                  <p className="mt-0.5 text-neutral-gray">{rec.rationale}</p>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Learning Goals Preview */}
      <Card>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-serif text-lg text-charcoal">
            {copy.student.goalsSectionTitle} ({learningGoals.length})
          </h2>
          <Link href="/student/learning-goals">
            <Button variant="outline" size="sm">
              {copy.student.manageGoalsCta}
            </Button>
          </Link>
        </div>
        {learningGoals.length === 0 ? (
          <EmptyState
            title={copy.student.emptyGoalsTitle}
            description={copy.student.emptyGoalsDesc}
          />
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {learningGoals.slice(0, 4).map((g) => (
              <div
                key={g.id}
                className="rounded border border-border-gray p-3 text-xs space-y-1"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-medium text-charcoal">
                    {g.title}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <Badge
                      variant={
                        g.origin === "student_personal" ? "default" : "gold"
                      }
                    >
                      {copy.common.goalOrigin[g.origin]}
                    </Badge>
                    {g.isTeacherVerified && (
                      <Badge variant="success">
                        <CheckCircle2 className="mr-1 inline h-3 w-3" />
                        {copy.student.teacherVerifiedBadge}
                      </Badge>
                    )}
                  </div>
                </div>
                {g.publicGuidance && (
                  <p className="text-neutral-gray">{g.publicGuidance}</p>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
