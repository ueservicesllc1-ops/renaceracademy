"use client";

import * as React from "react";
import type { LmsAnalyticsSummary } from "@/lib/db/repositories/lms-analytics.repository";
import {
  Alert,
  Card,
  EmptyState,
  ErrorState,
  Input,
  LoadingState,
  StatCard,
} from "@/components/ui";

export function LmsAnalyticsClient() {
  const [summary, setSummary] = React.useState<LmsAnalyticsSummary | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [programId, setProgramId] = React.useState("");

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = programId ? `?programId=${encodeURIComponent(programId)}` : "";
      const res = await fetch(`/api/admin/learning-analytics${qs}`);
      if (!res.ok) throw new Error("Failed to load LMS analytics");
      const data = await res.json();
      setSummary(data.summary);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load analytics");
    } finally {
      setLoading(false);
    }
  }, [programId]);

  React.useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-3">
        <Input
          placeholder="Filter by Program ID (e.g., piano)"
          value={programId}
          onChange={(e) => setProgramId(e.target.value)}
          className="w-64"
        />
      </div>

      <Alert variant="info" title="How LMS Metrics Are Calculated">
        Course completion rates reflect only confirmed completions of published required lessons—never passive video opens. Academic grades and competency achievement remain tracked separately.
      </Alert>

      {loading ? (
        <LoadingState label="Calculating LMS engagement analytics..." />
      ) : error || !summary ? (
        <ErrorState title="Analytics unavailable" description={error ?? "Error"} onRetry={load} />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Published Courses"
              value={String(summary.publishedCoursesCount)}
              helper={`${summary.draftCoursesCount} drafts`}
            />
            <StatCard
              label="Active Enrollments"
              value={String(summary.activeCourseEnrollmentsCount)}
              helper={`${summary.studentsInProgressCount} in progress`}
            />
            <StatCard
              label="Avg Completion Rate"
              value={
                summary.averageCompletionRate !== null
                  ? `${summary.averageCompletionRate}%`
                  : "—"
              }
              helper={`${summary.completedCoursesCount} courses completed`}
            />
            <StatCard
              label="Lessons Completed"
              value={String(summary.totalLessonsCompleted)}
              helper="Confirmed required & optional completions"
            />
          </div>

          <Card>
            <h3 className="mb-3 font-serif text-lg text-charcoal">Course Breakdown</h3>
            {summary.courseBreakdown.length === 0 ? (
              <EmptyState
                title="No courses match filter"
                description="Create and publish digital courses to view engagement breakdowns."
              />
            ) : (
              <div className="space-y-2 text-sm">
                {summary.courseBreakdown.map((c) => (
                  <div
                    key={c.courseId}
                    className="flex flex-wrap items-center justify-between gap-2 rounded border border-border-gray p-3"
                  >
                    <div>
                      <p className="font-medium text-charcoal">
                        {c.code} — {c.title}
                      </p>
                      <p className="text-xs text-neutral-gray">Program: {c.programId}</p>
                    </div>
                    <div className="text-right text-xs text-neutral-gray">
                      <span className="font-semibold text-charcoal">
                        {c.averageCompletion !== null ? `${c.averageCompletion}% avg` : "No learners"}
                      </span>{" "}
                      · {c.activeLearners} active · {c.completedLearners} completed
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
