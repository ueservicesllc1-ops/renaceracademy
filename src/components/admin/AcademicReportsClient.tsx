"use client";

import * as React from "react";
import type { AcademicReportSummary } from "@/lib/db/repositories/academic-reports.repository";
import { OFFICIAL_ACADEMIC_LEVEL_IDS } from "@/lib/db/models";
import {
  Alert,
  Card,
  ErrorState,
  Input,
  LoadingState,
  Select,
  StatCard,
} from "@/components/ui";

export function AcademicReportsClient() {
  const [summary, setSummary] = React.useState<AcademicReportSummary | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [programId, setProgramId] = React.useState("");
  const [academicLevelId, setAcademicLevelId] = React.useState("");

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (programId) params.set("programId", programId);
      if (academicLevelId) params.set("academicLevelId", academicLevelId);
      const res = await fetch(`/api/admin/reports/academic?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to load academic report");
      const data = await res.json();
      setSummary(data.summary);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load report");
    } finally {
      setLoading(false);
    }
  }, [programId, academicLevelId]);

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
          className="w-60"
        />
        <Select
          value={academicLevelId}
          onChange={(e) => setAcademicLevelId(e.target.value)}
          options={[
            { value: "", label: "All academic levels" },
            ...OFFICIAL_ACADEMIC_LEVEL_IDS.map((l) => ({ value: l, label: l })),
          ]}
          className="w-48"
        />
      </div>

      {loading ? (
        <LoadingState label="Calculating institutional academic analytics..." />
      ) : error || !summary ? (
        <ErrorState title="Report unavailable" description={error ?? "Error"} onRetry={load} />
      ) : (
        <>
          {summary.sampleSizeWarning && (
            <Alert variant="warning" title="Small sample size">
              Fewer than 5 published assessment results match the current filter. Interpret averages and completion rates with caution.
            </Alert>
          )}

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Average Performance"
              value={
                summary.averagePerformancePercentage !== null
                  ? `${summary.averagePerformancePercentage}%`
                  : "—"
              }
              helper={`Passing threshold: ${summary.passingThreshold}%`}
            />
            <StatCard
              label="Assessment Completion"
              value={
                summary.completionRatePercentage !== null
                  ? `${summary.completionRatePercentage}%`
                  : "—"
              }
              helper={`${summary.evaluatedResultsCount} evaluated / ${summary.totalSubmissions} submissions`}
            />
            <StatCard
              label="Pending Evaluations"
              value={String(summary.pendingEvaluationsCount)}
              helper="Submitted awaiting teacher review"
            />
            <StatCard
              label="Students Needing Support"
              value={String(summary.studentsNeedingSupportCount)}
              helper={`Average below ${summary.passingThreshold}%`}
            />
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <h3 className="mb-3 font-serif text-lg text-charcoal">
                Competency Achievement Distribution
              </h3>
              <div className="space-y-2 text-sm">
                {Object.entries(summary.competencyDistribution).map(([state, count]) => (
                  <div key={state} className="flex items-center justify-between border-b border-border-gray/60 py-1.5">
                    <span className="capitalize text-neutral-gray">{state.replace(/_/g, " ")}</span>
                    <span className="font-medium text-charcoal">{count}</span>
                  </div>
                ))}
              </div>
            </Card>
            <Card>
              <h3 className="mb-3 font-serif text-lg text-charcoal">
                Academic Level Progression Summary
              </h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between border-b border-border-gray/60 py-1.5">
                  <span className="text-neutral-gray">Under Review</span>
                  <span className="font-medium text-charcoal">{summary.progressionSummary.underReview}</span>
                </div>
                <div className="flex justify-between border-b border-border-gray/60 py-1.5">
                  <span className="text-neutral-gray">Approved</span>
                  <span className="font-medium text-charcoal">{summary.progressionSummary.approved}</span>
                </div>
                <div className="flex justify-between py-1.5">
                  <span className="text-neutral-gray">Rejected</span>
                  <span className="font-medium text-charcoal">{summary.progressionSummary.rejected}</span>
                </div>
              </div>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
