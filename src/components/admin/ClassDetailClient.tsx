"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, UserPlus } from "lucide-react";
import type {
  ClassAssignmentDocument,
  ClassGroupDocument,
  ClassSessionDocument,
  ScheduleDocument,
} from "@/lib/db/operations-models";
import { DAY_NAMES } from "@/lib/db/operations-models";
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
  Table,
  Tabs,
  useNotifications,
  type TableColumn,
} from "@/components/ui";

export function ClassDetailClient({
  classId,
  canWrite,
}: {
  classId: string;
  canWrite: boolean;
}) {
  const { notify } = useNotifications();
  const [cls, setCls] = React.useState<ClassGroupDocument | null>(null);
  const [assignments, setAssignments] = React.useState<ClassAssignmentDocument[]>(
    []
  );
  const [schedules, setSchedules] = React.useState<ScheduleDocument[]>([]);
  const [sessions, setSessions] = React.useState<ClassSessionDocument[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [assignOpen, setAssignOpen] = React.useState(false);
  const [studentId, setStudentId] = React.useState("");
  const [enrollmentId, setEnrollmentId] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  const [removeTarget, setRemoveTarget] =
    React.useState<ClassAssignmentDocument | null>(null);
  const [removeReason, setRemoveReason] = React.useState("");
  const [transferTargetId, setTransferTargetId] = React.useState("");

  const loadData = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/classes/${classId}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Class group not found");
      setCls(data.classGroup);
      setAssignments(data.assignments ?? []);
      setSchedules(data.schedules ?? []);
      setSessions(data.sessions ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load class");
    } finally {
      setLoading(false);
    }
  }, [classId]);

  React.useEffect(() => {
    loadData();
  }, [loadData]);

  const handleAssignStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/classes/${classId}/assignments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId: studentId.trim(),
          enrollmentId: enrollmentId.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Assignment failed");
      notify({ tone: "success", title: "Student assigned to class" });
      setAssignOpen(false);
      setStudentId("");
      setEnrollmentId("");
      loadData();
    } catch (err) {
      notify({
        tone: "error",
        title: "Assignment rejected",
        message: err instanceof Error ? err.message : "Error",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveOrTransfer = async (action: "remove" | "transfer") => {
    if (!removeTarget) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/classes/${classId}/assignments`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          assignmentId: removeTarget.id,
          action,
          reason: removeReason,
          targetClassGroupId:
            action === "transfer" ? transferTargetId.trim() : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Operation failed");
      notify({
        tone: "info",
        title:
          action === "transfer"
            ? "Student transferred (history preserved)"
            : "Student removed (history preserved)",
      });
      setRemoveTarget(null);
      setRemoveReason("");
      setTransferTargetId("");
      loadData();
    } catch (err) {
      notify({
        tone: "error",
        title: "Operation failed",
        message: err instanceof Error ? err.message : "Error",
      });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <Card padding="lg">
        <LoadingState variant="skeleton" label="Loading class group..." />
      </Card>
    );
  }
  if (error || !cls) {
    return (
      <ErrorState
        title="Unable to load class group"
        description={error ?? "Class group not found."}
        onRetry={loadData}
      />
    );
  }

  const assignmentCols: TableColumn<ClassAssignmentDocument>[] = [
    { key: "student", header: "Student ID", render: (r) => <span className="font-medium">{r.studentId}</span> },
    { key: "enrollment", header: "Enrollment", render: (r) => <span className="text-xs text-neutral-gray">{r.enrollmentId}</span> },
    { key: "status", header: "Status", render: (r) => <Badge variant={r.status === "active" ? "success" : "warning"}>{r.status}</Badge> },
    {
      key: "actions",
      header: "Action",
      align: "right",
      render: (r) =>
        canWrite && r.status === "active" ? (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setRemoveTarget(r)}
          >
            Remove / Transfer
          </Button>
        ) : null,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-eyebrow text-gold mb-1">
            {cls.code} · {cls.programId} · {cls.academicLevelId}
          </p>
          <h1 className="font-display text-3xl font-medium text-charcoal">
            {cls.name}
          </h1>
          <div className="mt-2 flex flex-wrap gap-2">
            <Badge variant="gold">{cls.status}</Badge>
            <Badge variant="default">
              Capacity: {cls.currentEnrolledCount} / {cls.maxCapacity}
            </Badge>
            <Badge variant="default">Teacher: {cls.teacherId}</Badge>
          </div>
        </div>
        <div className="flex gap-2">
          {canWrite && (
            <Button
              variant="primary"
              size="sm"
              leftIcon={<UserPlus className="h-4 w-4" />}
              onClick={() => setAssignOpen(true)}
            >
              Assign Student
            </Button>
          )}
          <Link
            href="/admin/classes"
            className="inline-flex h-9 items-center gap-2 rounded-[2px] border border-border-gray bg-white px-3 text-xs font-semibold uppercase tracking-[0.12em] text-charcoal hover:border-gold"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Classes</span>
          </Link>
        </div>
      </div>

      <Card padding="md">
        <Tabs
          tabs={[
            {
              id: "roster",
              label: "Students & History",
              badge: assignments.length,
              content:
                assignments.length === 0 ? (
                  <EmptyState
                    title="No students assigned yet"
                    description="Assign an enrolled student matching this class program, level, and period."
                  />
                ) : (
                  <Table
                    columns={assignmentCols}
                    data={assignments}
                    keyExtractor={(r) => r.id}
                    caption="Class student assignments"
                  />
                ),
            },
            {
              id: "schedules",
              label: "Schedules",
              badge: schedules.length,
              content:
                schedules.length === 0 ? (
                  <EmptyState
                    title="No schedules attached"
                    description="Create a recurring schedule for this class group under Schedules."
                  />
                ) : (
                  <div className="space-y-3">
                    {schedules.map((s) => (
                      <Card key={s.id} variant="ivory" padding="md">
                        <p className="font-medium text-charcoal">
                          {DAY_NAMES[s.dayOfWeek]} · {s.startTime}–{s.endTime} ({s.timeZone})
                        </p>
                        <p className="text-xs text-neutral-gray">
                          {s.startDate} to {s.endDate} · {s.modality} · Room:{" "}
                          {s.classroomId ?? "Online"}
                        </p>
                      </Card>
                    ))}
                  </div>
                ),
            },
            {
              id: "sessions",
              label: "Class Sessions",
              badge: sessions.length,
              content:
                sessions.length === 0 ? (
                  <EmptyState
                    title="No sessions generated yet"
                    description="Generate recurring sessions from an active schedule."
                  />
                ) : (
                  <div className="space-y-2">
                    {sessions.map((sess) => (
                      <div
                        key={sess.id}
                        className="flex items-center justify-between rounded-[2px] border border-border-gray bg-ivory/60 px-4 py-3 text-sm"
                      >
                        <span>
                          {sess.scheduledDate} · {sess.startTime}–{sess.endTime}
                        </span>
                        <Badge variant="gold">{sess.status}</Badge>
                      </div>
                    ))}
                  </div>
                ),
            },
          ]}
        />
      </Card>

      {/* Assign Student Modal */}
      <Modal
        open={assignOpen}
        onClose={() => setAssignOpen(false)}
        title="Assign Student to Class"
        size="sm"
      >
        <form onSubmit={handleAssignStudent} className="space-y-4">
          <FormField label="Student ID (UID)" htmlFor="as-stu" required>
            <Input
              id="as-stu"
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
            />
          </FormField>
          <FormField label="Active Enrollment ID" htmlFor="as-enr" required>
            <Input
              id="as-enr"
              value={enrollmentId}
              onChange={(e) => setEnrollmentId(e.target.value)}
            />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={() => setAssignOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={saving}>
              Assign
            </Button>
          </div>
        </form>
      </Modal>

      {/* Remove or Transfer Modal */}
      <Modal
        open={Boolean(removeTarget)}
        onClose={() => setRemoveTarget(null)}
        title="Remove or Transfer Student"
        size="sm"
      >
        <div className="space-y-4">
          <FormField label="Recorded Reason" htmlFor="rm-reason" required>
            <Input
              id="rm-reason"
              placeholder="Schedule conflict, level change, etc."
              value={removeReason}
              onChange={(e) => setRemoveReason(e.target.value)}
            />
          </FormField>
          <FormField
            label="Target Class Group ID (for Transfer only)"
            htmlFor="rm-target"
          >
            <Input
              id="rm-target"
              placeholder="Leave empty to remove only"
              value={transferTargetId}
              onChange={(e) => setTransferTargetId(e.target.value)}
            />
          </FormField>
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={() => setRemoveTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              size="sm"
              isLoading={saving}
              onClick={() => handleRemoveOrTransfer("remove")}
            >
              Remove
            </Button>
            {transferTargetId.trim() && (
              <Button
                variant="primary"
                size="sm"
                isLoading={saving}
                onClick={() => handleRemoveOrTransfer("transfer")}
              >
                Transfer
              </Button>
            )}
          </div>
        </div>
      </Modal>
    </div>
  );
}
