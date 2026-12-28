"use client";

import React, { useEffect, useState } from "react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Select } from "@/components/ui/Select";
import { Badge } from "@/components/ui/Badge";
import { Alert } from "@/components/ui/Alert";
import { EmptyState } from "@/components/ui/EmptyState";
import type { ParentOverviewChildCard } from "@/lib/portals/portal-unification";

interface AttendanceRecord {
  id: string;
  scheduledDate: string;
  programId: string;
  status: string;
  reason?: string;
}

export default function ParentAttendanceHubPage() {
  const [children, setChildren] = useState<ParentOverviewChildCard[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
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
    fetch(`/api/parent/children/${selectedId}/attendance`)
      .then((r) => r.json())
      .then((json) => {
        if (json.error) throw new Error(json.error);
        setRecords(json.items ?? json.attendance ?? []);
      })
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Failed to load attendance")
      );
  }, [selectedId]);

  const activeChild = children.find((c) => c.studentId === selectedId);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Attendance / Asistencia"
        description="Select a verified child to review their individual attendance rate and session history."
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
          description="Attendance records will appear once your guardian link is verified."
        />
      ) : (
        <>
          <Card className="p-4 flex flex-wrap items-center justify-between gap-4">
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
            {activeChild && (
              <div className="flex flex-wrap gap-3 text-xs text-[#555555]">
                <span>
                  Rate:{" "}
                  <strong>
                    {activeChild.attendanceSummary.attendanceRatePercentage !== null
                      ? `${activeChild.attendanceSummary.attendanceRatePercentage}%`
                      : "—"}
                  </strong>
                </span>
                <span>Present: {activeChild.attendanceSummary.presentCount}</span>
                <span>Late: {activeChild.attendanceSummary.lateCount}</span>
                <span>Excused: {activeChild.attendanceSummary.excusedCount}</span>
                <span>Absent: {activeChild.attendanceSummary.absentCount}</span>
              </div>
            )}
          </Card>

          <Card className="divide-y divide-[#E7E5E0] p-0">
            {records.length === 0 ? (
              <p className="p-5 text-sm text-[#777777]">
                No attendance records logged for this student yet.
              </p>
            ) : (
              records.map((r) => (
                <div
                  key={r.id}
                  className="flex flex-wrap items-center justify-between gap-2 p-4 text-sm"
                >
                  <div>
                    <p className="font-medium text-[#171717]">
                      {r.scheduledDate} &bull; {r.programId}
                    </p>
                    {r.reason && (
                      <p className="text-xs text-[#777777]">{r.reason}</p>
                    )}
                  </div>
                  <Badge
                    variant={
                      r.status === "present"
                        ? "success"
                        : r.status === "absent"
                          ? "error"
                          : "warning"
                    }
                  >
                    {r.status}
                  </Badge>
                </div>
              ))
            )}
          </Card>
        </>
      )}
    </div>
  );
}
