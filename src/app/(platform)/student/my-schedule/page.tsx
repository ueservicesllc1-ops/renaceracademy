"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";
import { EmptyState } from "@/components/ui/EmptyState";
import {
  DAY_NAMES,
  type ClassSessionDocument,
  type ScheduleDocument,
} from "@/lib/db/operations-models";
import { sanitizeSessionForFamilyOrStudent } from "@/lib/portals/portal-unification";

interface StudentSchedulePayload {
  schedules?: ScheduleDocument[];
  sessions?: ClassSessionDocument[];
}

export default function StudentMySchedulePage() {
  const [data, setData] = useState<StudentSchedulePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/student/operations")
      .then((r) => r.json())
      .then((json) => {
        if (json.error) throw new Error(json.error);
        setData(json);
      })
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Failed to load schedule")
      )
      .finally(() => setLoading(false));
  }, []);

  const schedules = data?.schedules ?? [];
  const sessions = (data?.sessions ?? []).map((s) =>
    sanitizeSessionForFamilyOrStudent(s, "America/New_York")
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Schedule / Mi Horario"
        description="Your weekly studio and online class times, substitute notifications, cancellations, and makeup sessions (America/New_York)."
        actions={
          <Link href="/student/makeup-requests">
            <Button size="sm" variant="secondary">
              Makeup Requests
            </Button>
          </Link>
        }
      />

      {error && (
        <Alert variant="error" title="Error">
          {error}
        </Alert>
      )}

      {loading ? (
        <Card className="p-6 text-sm text-[#777777]">Loading your schedule...</Card>
      ) : schedules.length === 0 && sessions.length === 0 ? (
        <EmptyState
          title="No scheduled classes yet"
          description="Your recurring weekly schedule and upcoming sessions will appear here once assigned."
        />
      ) : (
        <>
          <Card className="p-5 space-y-3">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-[#171717]">
              Weekly Recurring Classes
            </h2>
            {schedules.length === 0 ? (
              <p className="text-sm text-[#777777]">No active recurring schedules.</p>
            ) : (
              <div className="grid gap-3 md:grid-cols-2 text-sm">
                {schedules.map((sc) => (
                  <div key={sc.id} className="rounded-sm border border-[#E7E5E0] p-3">
                    <p className="font-medium text-[#171717]">
                      {DAY_NAMES[sc.dayOfWeek]} &bull; {sc.startTime}–{sc.endTime} ({sc.timeZone || "America/New_York"})
                    </p>
                    <p className="text-xs text-[#777777] capitalize">
                      {sc.programId.replace(/_/g, " ")} &bull; {sc.modality}
                      {sc.classroomId ? ` • Room ${sc.classroomId}` : ""}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-5 space-y-3">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-[#171717]">
              Upcoming &amp; Recent Sessions
            </h2>
            {sessions.length === 0 ? (
              <p className="text-sm text-[#777777]">No individual sessions scheduled.</p>
            ) : (
              <div className="divide-y divide-[#E7E5E0] text-sm">
                {sessions.map((s) => (
                  <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                    <div>
                      <p className="font-medium text-[#171717]">
                        {s.scheduledDate} &bull; {s.startTime}–{s.endTime} ({s.programId})
                      </p>
                      <p className="text-xs text-[#777777]">
                        Modality: {s.modality}
                        {s.sessionType === "makeup" ? " • Makeup Session" : ""}
                        {s.isSubstituteCovered ? " • Substitute Teacher" : ""}
                        {s.cancellationReason ? ` • Cancelled: ${s.cancellationReason}` : ""}
                      </p>
                      {s.onlineMeetingUrl && (
                        <a
                          href={s.onlineMeetingUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs font-medium text-[#C5A46D] hover:underline"
                        >
                          Join Online Class &rarr;
                        </a>
                      )}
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
        </>
      )}
    </div>
  );
}
