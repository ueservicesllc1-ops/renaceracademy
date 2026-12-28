"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";
import { EmptyState } from "@/components/ui/EmptyState";
import { ProgressBar } from "@/components/ui/ProgressBar";
import type { ParentOverviewResponse } from "@/lib/portals/portal-unification";

export default function ParentOverviewPage() {
  const [data, setData] = useState<ParentOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/parent/overview")
      .then((r) => r.json())
      .then((json) => {
        if (json.error) throw new Error(json.error);
        setData(json);
      })
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Failed to load family overview")
      )
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Family Dashboard / Panel Familiar"
        description="Individual academic, attendance, onboarding, schedule, and authorized billing summaries for each verified linked student."
      />

      {error && (
        <Alert variant="error" title="Error">
          {error}
        </Alert>
      )}

      {loading ? (
        <Card className="p-6 text-sm text-[#777777]">
          Loading verified family overview...
        </Card>
      ) : !data || data.children.length === 0 ? (
        <EmptyState
          title="No verified linked students yet"
          description="Your family dashboard will display your children's individual schedules, progress, and documents once administration verifies your guardian relationship."
        />
      ) : (
        <>
          {/* Individual Child Cards — Never Merging Different Children's Metrics */}
          <div className="grid gap-5 md:grid-cols-2">
            {data.children.map((child) => (
              <Card key={child.studentId} className="p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-mono text-[#777777]">
                      {child.studentCode} &bull; {child.relationshipType}
                    </p>
                    <h2 className="font-serif text-xl text-[#171717]">
                      {child.fullName}
                    </h2>
                    <p className="text-xs text-[#777777] capitalize">
                      {child.programIds.join(", ").replace(/_/g, " ") || "Program pending"} &bull;{" "}
                      {child.currentAcademicLevel} &bull; {child.modality}
                    </p>
                  </div>
                  <Badge
                    variant={
                      child.enrollmentStatus === "active" ? "success" : "warning"
                    }
                  >
                    {child.enrollmentStatus}
                  </Badge>
                </div>

                <div className="grid grid-cols-3 gap-3 border-y border-[#E7E5E0] py-3 text-xs">
                  <div>
                    <p className="text-[#777777]">Attendance</p>
                    <p className="mt-0.5 text-sm font-semibold text-[#171717]">
                      {child.attendanceSummary.attendanceRatePercentage !== null
                        ? `${child.attendanceSummary.attendanceRatePercentage}%`
                        : "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#777777]">Published Grades</p>
                    <p className="mt-0.5 text-sm font-semibold text-[#171717]">
                      {child.publishedGradesCount}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#777777]">Certificates</p>
                    <p className="mt-0.5 text-sm font-semibold text-[#171717]">
                      {child.validCertificatesCount}
                    </p>
                  </div>
                </div>

                {child.onboarding && !child.onboarding.isComplete && (
                  <div className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-[#777777]">Onboarding Progress</span>
                      <span className="font-medium text-[#171717]">
                        {child.onboarding.completionPercentage}%
                      </span>
                    </div>
                    <ProgressBar value={child.onboarding.completionPercentage} />
                  </div>
                )}

                {child.financialSummary ? (
                  <div className="rounded-sm border border-[#E7E5E0] bg-[#FAF9F6] p-3 text-xs flex items-center justify-between">
                    <span>
                      Outstanding Balance ({child.financialSummary.currency}):{" "}
                      <strong>
                        ${(child.financialSummary.outstandingBalanceCents / 100).toFixed(2)}
                      </strong>
                      {child.financialSummary.overdueInvoicesCount > 0 && (
                        <span className="ml-2 text-error">
                          ({child.financialSummary.overdueInvoicesCount} overdue)
                        </span>
                      )}
                    </span>
                    <Link
                      href={`/parent/children/${child.studentId}/finances`}
                      className="font-medium text-[#C5A46D] hover:underline"
                    >
                      Billing &rarr;
                    </Link>
                  </div>
                ) : (
                  <p className="text-[11px] text-[#777777]">
                    Financial billing is restricted to the designated responsible payer for this student.
                  </p>
                )}

                <div className="flex flex-wrap gap-2 pt-1">
                  <Link href={`/parent/children/${child.studentId}/progress`}>
                    <Button size="sm" variant="secondary">
                      Progress
                    </Button>
                  </Link>
                  <Link href={`/parent/children/${child.studentId}/grades`}>
                    <Button size="sm" variant="secondary">
                      Grades
                    </Button>
                  </Link>
                  <Link href={`/parent/children/${child.studentId}/onboarding`}>
                    <Button size="sm" variant="secondary">
                      Onboarding
                    </Button>
                  </Link>
                  <Link href="/parent/documents">
                    <Button size="sm" variant="ghost">
                      Certificates &amp; Docs
                    </Button>
                  </Link>
                </div>
              </Card>
            ))}
          </div>

          {/* Individualized Family Schedule Feed (Every Row Explicitly Tagged by Child) */}
          <Card className="p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-[#171717]">
                Upcoming Family Class Schedule ({data.timeZone})
              </h2>
              <Link
                href="/parent/schedules"
                className="text-xs font-medium text-[#C5A46D] hover:underline"
              >
                Full Schedule View &rarr;
              </Link>
            </div>
            {data.familyScheduleFeed.length === 0 ? (
              <p className="text-sm text-[#777777]">
                No upcoming class sessions scheduled yet.
              </p>
            ) : (
              <div className="divide-y divide-[#E7E5E0] text-sm">
                {data.familyScheduleFeed.slice(0, 10).map((s) => (
                  <div
                    key={`${s.studentId}_${s.id}`}
                    className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                  >
                    <div>
                      <p className="font-medium text-[#171717]">
                        <Badge variant="gold" className="mr-2">
                          {s.studentName}
                        </Badge>
                        {s.scheduledDate} &bull; {s.startTime}–{s.endTime} ({s.programId})
                      </p>
                      <p className="text-xs text-[#777777]">
                        Modality: {s.modality}
                        {s.sessionType === "makeup" ? " • Makeup Session" : ""}
                        {s.isSubstituteCovered ? " • Substitute Teacher Assigned" : ""}
                        {s.cancellationReason ? ` • Cancelled: ${s.cancellationReason}` : ""}
                      </p>
                    </div>
                    <Badge
                      variant={
                        s.status === "cancelled"
                          ? "error"
                          : s.status === "rescheduled"
                            ? "warning"
                            : "success"
                      }
                    >
                      {s.status}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {data.upcomingBlackouts.length > 0 && (
            <Card className="p-4 space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#777777]">
                Upcoming Institutional Holidays &amp; Studio Blackouts
              </p>
              <div className="flex flex-wrap gap-2 text-xs">
                {data.upcomingBlackouts.map((b) => (
                  <Badge key={b.id} variant="warning">
                    {b.title}: {b.startDate} to {b.endDate}
                  </Badge>
                ))}
              </div>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
