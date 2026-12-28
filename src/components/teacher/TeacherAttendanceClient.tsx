"use client";

import * as React from "react";
import type {
  AttendanceDocument,
  AttendanceStatus,
  ClassSessionDocument,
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

export function TeacherAttendanceClient() {
  const { notify } = useNotifications();
  const [sessions, setSessions] = React.useState<ClassSessionDocument[]>([]);
  const [records, setRecords] = React.useState<AttendanceDocument[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [markOpen, setMarkOpen] = React.useState(false);
  const [sessionId, setSessionId] = React.useState("");
  const [studentId, setStudentId] = React.useState("");
  const [status, setStatus] = React.useState<AttendanceStatus>("present");
  const [reason, setReason] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  const loadData = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/teacher/operations");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load attendance");
      setSessions(data.sessions ?? []);
      setRecords(data.attendance ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load data");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadData();
  }, [loadData]);

  const handleRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId,
          entries: [{ studentId: studentId.trim(), status, reason }],
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save attendance");
      notify({ tone: "success", title: "Attendance saved" });
      setMarkOpen(false);
      setStudentId("");
      setReason("");
      loadData();
    } catch (err) {
      notify({
        tone: "error",
        title: "Attendance error",
        message: err instanceof Error ? err.message : "Error",
      });
    } finally {
      setSaving(false);
    }
  };

  const cols: TableColumn<AttendanceDocument>[] = [
    { key: "date", header: "Date", render: (r) => <span>{r.scheduledDate}</span> },
    { key: "student", header: "Student", render: (r) => <span className="text-xs font-medium">{r.studentId}</span> },
    { key: "session", header: "Session", render: (r) => <span className="text-xs text-neutral-gray">{r.sessionId}</span> },
    { key: "status", header: "Status", render: (r) => <Badge variant={r.status === "present" ? "success" : "warning"}>{r.status}</Badge> },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-eyebrow text-gold mb-1">Teacher Portal</p>
          <h1 className="font-display text-3xl font-medium text-charcoal">
            Session Attendance
          </h1>
          <p className="mt-1 text-sm text-neutral-gray">
            Record and review attendance strictly for your assigned sessions.
          </p>
        </div>
        <Button
          variant="primary"
          size="md"
          onClick={() => {
            if (sessions[0]) setSessionId(sessions[0].id);
            setMarkOpen(true);
          }}
        >
          Record Attendance
        </Button>
      </div>

      {loading ? (
        <Card padding="lg">
          <LoadingState variant="skeleton" label="Loading attendance..." />
        </Card>
      ) : error ? (
        <ErrorState
          title="Unable to load attendance"
          description={error}
          onRetry={loadData}
        />
      ) : records.length === 0 ? (
        <EmptyState
          title="No attendance recorded yet"
          description="Use 'Record Attendance' to mark enrolled students for an assigned session."
        />
      ) : (
        <Table
          columns={cols}
          data={records}
          keyExtractor={(r) => r.id}
          caption="Teacher attendance records"
        />
      )}

      <Modal
        open={markOpen}
        onClose={() => setMarkOpen(false)}
        title="Record Session Attendance"
        size="sm"
      >
        <form onSubmit={handleRecord} className="space-y-4">
          <FormField label="Assigned Session" htmlFor="ta-sess" required>
            <Select
              id="ta-sess"
              value={sessionId}
              onChange={(e) => setSessionId(e.target.value)}
              options={
                sessions.length > 0
                  ? sessions.map((s) => ({
                      value: s.id,
                      label: `${s.scheduledDate} · ${s.startTime} (${s.programId})`,
                    }))
                  : [{ value: "", label: "No sessions available" }]
              }
            />
          </FormField>
          <FormField label="Enrolled Student ID" htmlFor="ta-stu" required>
            <Input
              id="ta-stu"
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
            />
          </FormField>
          <FormField label="Status" htmlFor="ta-st">
            <Select
              id="ta-st"
              value={status}
              onChange={(e) => setStatus(e.target.value as AttendanceStatus)}
              options={[
                { value: "present", label: "Present" },
                { value: "late", label: "Late" },
                { value: "excused", label: "Excused" },
                { value: "absent", label: "Absent" },
              ]}
            />
          </FormField>
          <FormField label="Optional Reason" htmlFor="ta-rs">
            <Input
              id="ta-rs"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={() => setMarkOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={saving}>
              Save Attendance
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
