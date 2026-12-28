"use client";

import React, { useEffect, useState } from "react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Select } from "@/components/ui/Select";
import { Badge } from "@/components/ui/Badge";
import { Alert } from "@/components/ui/Alert";
import { EmptyState } from "@/components/ui/EmptyState";
import { DAY_NAMES } from "@/lib/db/operations-models";
import type {
  ParentOverviewChildCard,
  sanitizeSessionForFamilyOrStudent,
} from "@/lib/portals/portal-unification";

interface ChildSchedulePayload {
  timeZone: string;
  schedules: Array<{
    id: string;
    dayOfWeek: number;
    startTime: string;
    endTime: string;
    programId: string;
    modality: string;
    classroomId: string | null;
  }>;
  sessions: Array<ReturnType<typeof sanitizeSessionForFamilyOrStudent>>;
  blackouts: Array<{
    id: string;
    title: string;
    eventType: string;
    startDate: string;
    endDate: string;
  }>;
}

export default function ParentSchedulesPage() {
  const [children, setChildren] = useState<ParentOverviewChildCard[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [schedData, setSchedData] = useState<ChildSchedulePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/parent/overview")
      .then((r) => r.json())
      .then((json) => {
        const list: ParentOverviewChildCard[] = json.children ?? [];
        setChildren(list);
        if (list.length > 0) setSelectedId(list[0].studentId);
      })
      .catch(() => setError("Failed to load children"))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    fetch(`/api/parent/children/${selectedId}/schedule`)
      .then((r) => r.json())
      .then((json) => {
        if (json.error) throw new Error(json.error);
        setSchedData(json);
      })
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Failed to load schedule")
      );
  }, [selectedId]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Family Schedules / Horarios"
        description="Review each verified child's recurring classes, substitute coverage, cancellations, makeup sessions, and institutional holiday blackouts."
      />

      {error && (
        <Alert variant="error" title="Error">
          {error}
        </Alert>
      )}

      {loading ? (
        <Card className="p-6 text-sm text-[#777777]">Loading...</Card>
      ) : children.length === 0 ? (
        <EmptyState
          title="No verified linked students"
          description="Child schedules will appear here once your guardian link is verified."
        />
      ) : (
        <>
          <Card className="p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-[260px]">
              <Select
                value={selectedId}
                onChange={(e) => setSelectedId(e.target.value)}
                options={children.map((c) => ({
                  value: c.studentId,
                  label: c.fullName,
                }))}
              />
            </div>
            <span className="text-xs text-[#777777]">
              Institutional Time Zone: {schedData?.timeZone ?? "America/New_York"}
            </span>
          </Card>

          {schedData && (
            <>
              {schedData.blackouts.length > 0 && (
                <Card className="p-4 space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#777777]">
                    Institutional Holidays &amp; Blackout Dates
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {schedData.blackouts.map((b) => (
                      <Badge key={b.id} variant="warning">
                        {b.title}: {b.startDate} – {b.endDate}
                      </Badge>
                    ))}
                  </div>
                </Card>
              )}

              <Card className="p-5 space-y-3">
                <h2 className="text-sm font-semibold uppercase tracking-wider text-[#171717]">
                  Weekly Recurring Classes
                </h2>
                {schedData.schedules.length === 0 ? (
                  <p className="text-sm text-[#777777]">No active recurring schedules.</p>
                ) : (
                  <div className="grid gap-3 md:grid-cols-2 text-sm">
                    {schedData.schedules.map((sc) => (
                      <div key={sc.id} className="rounded-sm border border-[#E7E5E0] p-3">
                        <p className="font-medium text-[#171717]">
                          {DAY_NAMES[sc.dayOfWeek]} &bull; {sc.startTime}–{sc.endTime}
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
                  Scheduled, Makeup, Substituted &amp; Cancelled Sessions
                </h2>
                {schedData.sessions.length === 0 ? (
                  <p className="text-sm text-[#777777]">No individual sessions generated yet.</p>
                ) : (
                  <div className="divide-y divide-[#E7E5E0] text-sm">
                    {schedData.sessions.map((s) => (
                      <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                        <div>
                          <p className="font-medium text-[#171717]">
                            {s.scheduledDate} &bull; {s.startTime}–{s.endTime} ({s.programId})
                          </p>
                          <p className="text-xs text-[#777777]">
                            Modality: {s.modality}
                            {s.sessionType === "makeup" ? " • Makeup Class" : ""}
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
                              Join Online Classroom &rarr;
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
        </>
      )}
    </div>
  );
}
