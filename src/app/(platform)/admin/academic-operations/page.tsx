"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Alert } from "@/components/ui/Alert";
import { EmptyState } from "@/components/ui/EmptyState";
import type { OperationalReportSummary } from "@/lib/operations/academic-operations-engine";
import type { ClassSessionDocument } from "@/lib/db/operations-models";

interface OperationsOverviewResponse {
  report: OperationalReportSummary;
  waitingListCount: number;
  studentsAwaitingPlacementCount: number;
  upcomingBlackoutCount: number;
  todaySessions: ClassSessionDocument[];
}

export default function AdminAcademicOperationsPage() {
  const [data, setData] = useState<OperationsOverviewResponse | null>(null);
  const [periodFilter, setPeriodFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const sp = new URLSearchParams();
      if (periodFilter.trim()) sp.set("academicPeriodId", periodFilter.trim());
      const res = await fetch(
        `/api/admin/academic-operations/reports?${sp.toString()}`
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Failed to load operations report");
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load operations");
    } finally {
      setLoading(false);
    }
  }, [periodFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const report = data?.report;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Academic Operations & Reports"
        description="Live institutional operations command center: daily schedule board, attendance metrics, teacher activity, makeups, and period readiness."
        actions={
          <div className="flex flex-wrap gap-2">
            <Link href="/admin/academic-policies">
              <Button size="sm" variant="secondary">
                Academic Policies
              </Button>
            </Link>
            <Link href="/admin/academic-calendar">
              <Button size="sm" variant="secondary">
                Calendar &amp; Blackouts
              </Button>
            </Link>
            <Link href="/admin/makeup-requests">
              <Button size="sm" variant="gold">
                Makeup Queue
              </Button>
            </Link>
          </div>
        }
      />

      {error && (
        <Alert variant="error" title="Error">
          {error}
        </Alert>
      )}

      <Card className="p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="min-w-[240px] flex-1">
            <Input
              placeholder="Filter operational report by Academic Period ID (optional)..."
              value={periodFilter}
              onChange={(e) => setPeriodFilter(e.target.value)}
            />
          </div>
          <Button size="sm" variant="secondary" onClick={load}>
            Refresh Report
          </Button>
        </div>
      </Card>

      {loading || !report ? (
        <Card className="p-6 text-sm text-[#777777]">
          Loading real-time academic operations data...
        </Card>
      ) : (
        <>
          {/* Operational Readiness KPIs */}
          <div className="grid gap-4 md:grid-cols-4">
            <Card className="p-4">
              <p className="text-xs uppercase tracking-wider text-[#777777]">
                Attendance Rate
              </p>
              <p className="mt-1 text-2xl font-semibold text-[#171717]">
                {report.attendance.attendanceRatePercentage}%
              </p>
              <p className="mt-1 text-xs text-[#777777]">
                {report.attendance.presentCount} present &bull; {report.attendance.lateCount} late &bull; {report.attendance.absentCount} absent
              </p>
            </Card>

            <Card className="p-4">
              <p className="text-xs uppercase tracking-wider text-[#777777]">
                Sessions Executed
              </p>
              <p className="mt-1 text-2xl font-semibold text-[#171717]">
                {report.sessions.completed} / {report.sessions.total}
              </p>
              <p className="mt-1 text-xs text-[#777777]">
                {report.sessions.cancelled} cancelled &bull; {report.sessions.makeupSessions} makeup &bull; {report.sessions.substituteCoveredSessions} sub-covered
              </p>
            </Card>

            <Card className="p-4">
              <p className="text-xs uppercase tracking-wider text-[#777777]">
                Action Alerts
              </p>
              <p className="mt-1 text-2xl font-semibold text-[#171717]">
                {report.attendance.sessionsMissingAttendance + report.makeups.pendingRequests}
              </p>
              <p className="mt-1 text-xs text-[#777777]">
                {report.attendance.sessionsMissingAttendance} missing attendance &bull; {report.makeups.pendingRequests} pending makeups
              </p>
            </Card>

            <Card className="p-4">
              <p className="text-xs uppercase tracking-wider text-[#777777]">
                Placement &amp; Waitlists
              </p>
              <p className="mt-1 text-2xl font-semibold text-[#171717]">
                {data.studentsAwaitingPlacementCount}
              </p>
              <p className="mt-1 text-xs text-[#777777]">
                awaiting class &bull; {data.waitingListCount} waitlisted &bull; {data.upcomingBlackoutCount} blackout dates
              </p>
            </Card>
          </div>

          {/* Today's Class Sessions */}
          <Card className="p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-[#171717]">
                Today&apos;s Scheduled Sessions
              </h2>
              <Link
                href="/admin/class-sessions"
                className="text-xs font-medium text-[#C5A46D] hover:underline"
              >
                Manage All Sessions &rarr;
              </Link>
            </div>
            {data.todaySessions.length === 0 ? (
              <EmptyState
                title="No sessions scheduled for today"
                description="Recurring and makeup sessions scheduled for today's date will appear here."
              />
            ) : (
              <div className="divide-y divide-[#E7E5E0] text-sm">
                {data.todaySessions.map((s) => (
                  <div
                    key={s.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                  >
                    <div>
                      <p className="font-medium text-[#171717]">
                        {s.startTime}–{s.endTime} &bull; Class {s.classGroupId}
                      </p>
                      <p className="text-xs text-[#777777]">
                        Teacher: {s.substituteTeacherId ? `${s.substituteTeacherId} (Sub)` : s.teacherId} &bull; Modality: {s.modality}
                      </p>
                    </div>
                    <Badge
                      variant={
                        s.status === "completed"
                          ? "success"
                          : s.status === "cancelled"
                            ? "error"
                            : "warning"
                      }
                    >
                      {s.status}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Teacher Teaching Activity */}
          <Card className="p-5 space-y-3">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-[#171717]">
              Teacher Teaching Activity
            </h2>
            {report.teacherActivity.length === 0 ? (
              <p className="text-sm text-[#777777]">
                No completed or cancelled sessions recorded yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[#E7E5E0] text-xs uppercase text-[#777777]">
                    <tr>
                      <th className="py-2 pr-4">Teacher ID</th>
                      <th className="py-2 pr-4">Completed</th>
                      <th className="py-2 pr-4">Cancelled</th>
                      <th className="py-2 pr-4">Substitute Sessions</th>
                      <th className="py-2">Total Teaching Minutes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E7E5E0]">
                    {report.teacherActivity.map((t) => (
                      <tr key={t.teacherId}>
                        <td className="py-2 pr-4 font-medium text-[#171717]">
                          {t.teacherId}
                        </td>
                        <td className="py-2 pr-4">{t.completedSessions}</td>
                        <td className="py-2 pr-4">{t.cancelledSessions}</td>
                        <td className="py-2 pr-4">{t.substituteSessionsTaught}</td>
                        <td className="py-2">{t.totalTeachingMinutes} min</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          {/* Student Participation & Makeup Breakdown */}
          <div className="grid gap-4 md:grid-cols-2">
            <Card className="p-5 space-y-2">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-[#171717]">
                Student Participation &amp; Practice
              </h2>
              <p className="text-sm text-[#171717]">
                Active Class Assignments: <strong>{report.studentParticipation.activeAssignmentsCount}</strong>
              </p>
              <p className="text-sm text-[#171717]">
                Recorded Practice Logs: <strong>{report.studentParticipation.totalPracticeLogs}</strong>
              </p>
              <p className="text-sm text-[#171717]">
                Total Practice Time: <strong>{report.studentParticipation.totalPracticeMinutes} min</strong> (avg {report.studentParticipation.averagePracticeMinutesPerLog} min/log)
              </p>
            </Card>

            <Card className="p-5 space-y-2">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-[#171717]">
                Makeup Class Operations
              </h2>
              <p className="text-sm text-[#171717]">
                Total Requests: <strong>{report.makeups.totalRequests}</strong>
              </p>
              <p className="text-sm text-[#171717]">
                Pending Review: <strong>{report.makeups.pendingRequests}</strong> &bull; Approved/Scheduled: <strong>{report.makeups.approvedOrScheduled}</strong>
              </p>
              <p className="text-sm text-[#171717]">
                Completed: <strong>{report.makeups.completed}</strong> &bull; Rejected: <strong>{report.makeups.rejected}</strong>
              </p>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
