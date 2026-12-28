"use client";

import React, { useCallback, useEffect, useState } from "react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";
import { EmptyState } from "@/components/ui/EmptyState";
import type { MakeupRequestDocument } from "@/lib/db/academic-operations-models";

export default function AdminMakeupRequestsPage() {
  const [items, setItems] = useState<MakeupRequestDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notesById, setNotesById] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/makeup-requests");
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Failed to load makeup requests");
      setItems(json.items ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function decide(
    requestId: string,
    status: "approved" | "scheduled" | "completed" | "rejected"
  ) {
    const reviewNotes = (notesById[requestId] ?? "").trim();
    if (reviewNotes.length < 3) {
      setError("Please provide review notes (at least 3 characters).");
      return;
    }
    setBusyId(requestId);
    setError(null);
    try {
      const res = await fetch("/api/admin/makeup-requests", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestId, status, reviewNotes }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Decision failed");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Makeup Class Requests"
        description="Review eligible student makeup requests for excused absences and academy-cancelled sessions."
      />

      {error && (
        <Alert variant="error" title="Error">
          {error}
        </Alert>
      )}

      {loading ? (
        <Card className="p-6 text-sm text-[#777777]">Loading makeup queue...</Card>
      ) : items.length === 0 ? (
        <EmptyState
          title="No makeup requests in queue"
          description="Eligible student and guardian makeup requests will appear here for coordinator review."
        />
      ) : (
        <Card className="divide-y divide-[#E7E5E0] p-0">
          {items.map((req) => (
            <div key={req.id} className="p-4 space-y-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-medium text-[#171717]">
                    Student {req.studentId} &bull; Session {req.originalSessionDate}
                  </p>
                  <p className="text-xs text-[#777777]">
                    Class: {req.classGroupId} &bull; Attendance: {req.originalAttendanceStatus ?? "n/a"} &bull; Session: {req.originalSessionStatus}
                  </p>
                </div>
                <Badge
                  variant={
                    req.status === "completed" || req.status === "approved" || req.status === "scheduled"
                      ? "success"
                      : req.status === "rejected"
                        ? "error"
                        : "warning"
                  }
                >
                  {req.status}
                </Badge>
              </div>
              <p className="text-xs text-[#555555]">Reason: {req.reason}</p>
              {req.preferredDatesNotes && (
                <p className="text-xs text-[#777777]">
                  Preferred dates: {req.preferredDatesNotes}
                </p>
              )}
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex-1 min-w-[220px]">
                  <Input
                    placeholder="Coordinator review notes..."
                    value={notesById[req.id] ?? ""}
                    onChange={(e) =>
                      setNotesById((prev) => ({ ...prev, [req.id]: e.target.value }))
                    }
                  />
                </div>
                <Button
                  size="sm"
                  variant="gold"
                  disabled={busyId === req.id}
                  onClick={() => decide(req.id, "approved")}
                >
                  Approve
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={busyId === req.id}
                  onClick={() => decide(req.id, "scheduled")}
                >
                  Mark Scheduled
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  disabled={busyId === req.id}
                  onClick={() => decide(req.id, "rejected")}
                >
                  Reject
                </Button>
              </div>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}
