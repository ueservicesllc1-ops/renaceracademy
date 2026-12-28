"use client";

import * as React from "react";
import type {
  AttendanceDocument,
  AttendanceStatus,
} from "@/lib/db/operations-models";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  FormField,
  Input,
  LoadingState,
  Modal,
  Select,
  Table,
  useNotifications,
  type TableColumn,
} from "@/components/ui";

export function AdminAttendanceClient({ canWrite }: { canWrite: boolean }) {
  const { notify } = useNotifications();
  const [items, setItems] = React.useState<AttendanceDocument[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [programFilter, setProgramFilter] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("");

  const [editing, setEditing] = React.useState<AttendanceDocument | null>(null);
  const [nextStatus, setNextStatus] = React.useState<AttendanceStatus>("present");
  const [note, setNote] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  const loadAttendance = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (programFilter) params.set("programId", programFilter);
      if (statusFilter) params.set("status", statusFilter);
      const res = await fetch(`/api/admin/attendance?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load attendance");
      setItems(data.items ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load attendance");
    } finally {
      setLoading(false);
    }
  }, [programFilter, statusFilter]);

  React.useEffect(() => {
    loadAttendance();
  }, [loadAttendance]);

  const handleCorrect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      const res = await fetch("/api/admin/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: editing.sessionId,
          entries: [
            {
              studentId: editing.studentId,
              status: nextStatus,
              administrativeNote: note,
            },
          ],
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Correction failed");
      notify({
        tone: "success",
        title: "Attendance corrected",
        message: "Correction recorded in auditLogs.",
      });
      setEditing(null);
      loadAttendance();
    } catch (err) {
      notify({
        tone: "error",
        title: "Correction failed",
        message: err instanceof Error ? err.message : "Error",
      });
    } finally {
      setSaving(false);
    }
  };

  const columns: TableColumn<AttendanceDocument>[] = [
    { key: "date", header: "Date", render: (r) => <span>{r.scheduledDate}</span> },
    { key: "student", header: "Student ID", render: (r) => <span className="text-xs font-medium">{r.studentId}</span> },
    { key: "program", header: "Program", render: (r) => <Badge variant="default">{r.programId}</Badge> },
    {
      key: "status",
      header: "Status",
      render: (r) => (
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
      ),
    },
    {
      key: "action",
      header: "Correction",
      align: "right",
      render: (r) =>
        canWrite ? (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setEditing(r);
              setNextStatus(r.status);
              setNote(r.administrativeNote);
            }}
          >
            Correct
          </Button>
        ) : null,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-eyebrow text-gold mb-1">Class Operations</p>
          <h1 className="font-display text-3xl font-medium text-charcoal">
            Institutional Attendance Ledger
          </h1>
          <p className="mt-1 text-sm text-neutral-gray">
            Review recorded attendance across sessions with audited administrative corrections.
          </p>
        </div>
        <div className="flex gap-2">
          <Select
            aria-label="Filter by program"
            value={programFilter}
            onChange={(e) => setProgramFilter(e.target.value)}
            className="w-40"
            options={[
              { value: "", label: "All Programs" },
              { value: "piano", label: "Piano" },
              { value: "guitar", label: "Guitar" },
              { value: "bass", label: "Bass" },
              { value: "drums", label: "Drums" },
              { value: "singing", label: "Singing" },
              { value: "music-production", label: "Music Production" },
            ]}
          />
          <Select
            aria-label="Filter by attendance status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-36"
            options={[
              { value: "", label: "All Statuses" },
              { value: "present", label: "Present" },
              { value: "late", label: "Late" },
              { value: "excused", label: "Excused" },
              { value: "absent", label: "Absent" },
            ]}
          />
        </div>
      </div>

      {loading ? (
        <Card padding="lg">
          <LoadingState variant="skeleton" label="Loading attendance records..." />
        </Card>
      ) : error ? (
        <ErrorState
          title="Unable to load attendance"
          description={error}
          onRetry={loadAttendance}
        />
      ) : items.length === 0 ? (
        <EmptyState
          title="No attendance records recorded yet"
          description="Attendance recorded by teachers or administrators for eligible sessions will appear here."
        />
      ) : (
        <Table
          columns={columns}
          data={items}
          keyExtractor={(r) => r.id}
          caption="Institutional attendance records"
        />
      )}

      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title="Correct Attendance Record"
        size="sm"
      >
        <form onSubmit={handleCorrect} className="space-y-4">
          <FormField label="Status" htmlFor="att-st">
            <Select
              id="att-st"
              value={nextStatus}
              onChange={(e) => setNextStatus(e.target.value as AttendanceStatus)}
              options={[
                { value: "present", label: "Present" },
                { value: "late", label: "Late" },
                { value: "excused", label: "Excused" },
                { value: "absent", label: "Absent" },
              ]}
            />
          </FormField>
          <FormField label="Administrative Correction Note" htmlFor="att-note" required>
            <Input
              id="att-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={saving}>
              Save Correction
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
