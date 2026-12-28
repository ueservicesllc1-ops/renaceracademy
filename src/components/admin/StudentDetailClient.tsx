"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import type {
  AcademicLevelId,
  AuditLogDocument,
  EnrollmentDocument,
  Modality,
  StudentDocument,
} from "@/lib/db/models";
import type { AccountStatus } from "@/lib/auth/roles";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardHeader,
  CardTitle,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  FormField,
  Input,
  LoadingState,
  Select,
  StatusIndicator,
  Table,
  Textarea,
  useNotifications,
  type TableColumn,
} from "@/components/ui";

export function StudentDetailClient({
  studentId,
  canEdit,
}: {
  studentId: string;
  canEdit: boolean;
}) {
  const { notify } = useNotifications();
  const [student, setStudent] = React.useState<StudentDocument | null>(null);
  const [enrollments, setEnrollments] = React.useState<EnrollmentDocument[]>([]);
  const [auditLogs, setAuditLogs] = React.useState<AuditLogDocument[]>([]);
  const [canViewAudit, setCanViewAudit] = React.useState(false);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [phone, setPhone] = React.useState("");
  const [level, setLevel] = React.useState<AcademicLevelId>("initiation");
  const [modality, setModality] = React.useState<Modality>("in_person");
  const [notes, setNotes] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  const [confirmStatus, setConfirmStatus] = React.useState<AccountStatus | null>(
    null
  );

  const loadProfile = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/students/${studentId}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load student");
      setStudent(data.student);
      setEnrollments(data.enrollments ?? []);
      setAuditLogs(data.auditLogs ?? []);
      setCanViewAudit(Boolean(data.canViewAudit));
      setPhone(data.student.phone ?? "");
      setLevel(data.student.currentAcademicLevel);
      setModality(data.student.modality);
      setNotes(data.student.notes ?? "");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load student");
    } finally {
      setLoading(false);
    }
  }, [studentId]);

  React.useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/students/${studentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: phone || null,
          currentAcademicLevel: level,
          modality,
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Update failed");
      setStudent(data.student);
      notify({
        tone: "success",
        title: "Student updated",
        message: "Changes saved and recorded in audit logs.",
      });
      loadProfile();
    } catch (err) {
      notify({
        tone: "error",
        title: "Update failed",
        message: err instanceof Error ? err.message : "Unable to update student",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (newStatus: AccountStatus) => {
    try {
      const res = await fetch(`/api/admin/students/${studentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accountStatus: newStatus }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Status change failed");
      setStudent(data.student);
      notify({
        tone: "info",
        title: "Account status updated",
        message: `Student account status is now ${newStatus}.`,
      });
      loadProfile();
    } catch (err) {
      notify({
        tone: "error",
        title: "Status change failed",
        message: err instanceof Error ? err.message : "Unable to change status",
      });
    }
  };

  if (loading) {
    return (
      <Card padding="lg">
        <LoadingState variant="skeleton" label="Loading student profile..." />
      </Card>
    );
  }
  if (error || !student) {
    return (
      <ErrorState
        title="Unable to load student profile"
        description={error ?? "Student not found."}
        onRetry={loadProfile}
      />
    );
  }

  const enrollmentCols: TableColumn<EnrollmentDocument>[] = [
    { key: "program", header: "Program", render: (r) => <Badge variant="gold">{r.programId}</Badge> },
    { key: "level", header: "Level", render: (r) => <span className="capitalize">{r.academicLevelId}</span> },
    { key: "modality", header: "Modality", render: (r) => <span>{r.modality}</span> },
    { key: "status", header: "Status", render: (r) => <Badge variant="default">{r.enrollmentStatus}</Badge> },
    { key: "payment", header: "Payment", render: (r) => <Badge variant="warning">{r.paymentStatus}</Badge> },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-eyebrow text-gold mb-1">{student.studentCode}</p>
          <h1 className="font-display text-3xl font-medium text-charcoal">
            {student.fullName || student.email}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <StatusIndicator
              status={student.accountStatus === "active" ? "active" : "error"}
              label={`Account: ${student.accountStatus}`}
            />
            <Badge variant="gold">Enrollment: {student.enrollmentStatus}</Badge>
          </div>
        </div>
        <Link
          href="/admin/students"
          className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-charcoal hover:text-gold"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Student Directory</span>
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Editable Profile */}
        <div className="lg:col-span-7">
          <Card padding="lg">
            <CardHeader>
              <CardTitle>Personal & Academic Information</CardTitle>
            </CardHeader>
            <dl className="mb-5 grid grid-cols-1 gap-3 border-b border-border-gray pb-5 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs uppercase tracking-wider text-neutral-gray">Email</dt>
                <dd className="font-medium text-charcoal">{student.email}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wider text-neutral-gray">Date of Birth</dt>
                <dd className="font-medium text-charcoal">{student.dateOfBirth ?? "Not provided"}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wider text-neutral-gray">Preferred Language</dt>
                <dd className="font-medium text-charcoal uppercase">{student.preferredLanguage}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wider text-neutral-gray">Linked Parents</dt>
                <dd className="font-medium text-charcoal">
                  {student.parentIds.length > 0 ? student.parentIds.join(", ") : "None linked"}
                </dd>
              </div>
            </dl>

            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <FormField label="Phone" htmlFor="ed-phone">
                  <Input
                    id="ed-phone"
                    value={phone}
                    disabled={!canEdit}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </FormField>
                <FormField label="Academic Level" htmlFor="ed-level">
                  <Select
                    id="ed-level"
                    value={level}
                    disabled={!canEdit}
                    onChange={(e) => setLevel(e.target.value as AcademicLevelId)}
                    options={[
                      { value: "initiation", label: "Initiation" },
                      { value: "beginner", label: "Beginner" },
                      { value: "intermediate", label: "Intermediate" },
                      { value: "advanced", label: "Advanced" },
                      { value: "specialization", label: "Specialization" },
                    ]}
                  />
                </FormField>
                <FormField label="Modality" htmlFor="ed-mod">
                  <Select
                    id="ed-mod"
                    value={modality}
                    disabled={!canEdit}
                    onChange={(e) => setModality(e.target.value as Modality)}
                    options={[
                      { value: "in_person", label: "In-Person" },
                      { value: "online", label: "Online" },
                      { value: "hybrid", label: "Hybrid" },
                    ]}
                  />
                </FormField>
              </div>

              <FormField label="Administrative Notes" htmlFor="ed-notes">
                <Textarea
                  id="ed-notes"
                  rows={3}
                  disabled={!canEdit}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </FormField>

              {canEdit && (
                <Button type="submit" variant="primary" size="md" isLoading={saving}>
                  Save Changes
                </Button>
              )}
            </form>
          </Card>
        </div>

        {/* Account Controls */}
        <div className="lg:col-span-5 space-y-6">
          <Card variant="ivory" padding="md">
            <CardHeader>
              <CardTitle>Controlled Account Status</CardTitle>
            </CardHeader>
            <p className="text-xs leading-relaxed text-neutral-gray mb-4">
              Permanent student deletion is disabled to preserve academic history.
              Use controlled suspension or deactivation instead.
            </p>
            {canEdit ? (
              <div className="flex flex-wrap gap-2">
                {student.accountStatus !== "active" && (
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => setConfirmStatus("active")}
                  >
                    Activate Account
                  </Button>
                )}
                {student.accountStatus !== "suspended" && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setConfirmStatus("suspended")}
                  >
                    Suspend Account
                  </Button>
                )}
                {student.accountStatus !== "disabled" && (
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => setConfirmStatus("disabled")}
                  >
                    Disable Account
                  </Button>
                )}
              </div>
            ) : (
              <Alert variant="info">Read-only access for your role.</Alert>
            )}
          </Card>
        </div>
      </div>

      {/* Enrollment History */}
      <Card padding="md">
        <CardHeader>
          <CardTitle>Enrollment History</CardTitle>
          <Link
            href="/admin/enrollments"
            className="text-xs font-semibold uppercase tracking-[0.12em] text-gold hover:underline"
          >
            Manage Enrollments
          </Link>
        </CardHeader>
        {enrollments.length === 0 ? (
          <EmptyState
            title="No enrollments recorded"
            description="Enrollments linked to this student will appear here."
          />
        ) : (
          <Table
            columns={enrollmentCols}
            data={enrollments}
            keyExtractor={(r) => r.id}
            caption="Student enrollment history"
          />
        )}
      </Card>

      {/* Audit History */}
      {canViewAudit && (
        <Card padding="md">
          <CardHeader>
            <CardTitle>Activity & Audit History</CardTitle>
          </CardHeader>
          {auditLogs.length === 0 ? (
            <p className="text-sm text-neutral-gray">No audit entries recorded yet.</p>
          ) : (
            <ul className="divide-y divide-border-gray text-sm">
              {auditLogs.map((log) => (
                <li key={log.id} className="py-2.5 flex items-center justify-between gap-4">
                  <span>{log.summary}</span>
                  <span className="text-xs text-neutral-gray shrink-0">
                    {new Date(log.createdAt).toLocaleString()}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      <ConfirmDialog
        open={Boolean(confirmStatus)}
        onClose={() => setConfirmStatus(null)}
        onConfirm={() => {
          if (confirmStatus) handleStatusChange(confirmStatus);
        }}
        title={`Change account status to "${confirmStatus ?? ""}"?`}
        description="This action updates Firebase custom claims, revokes active sessions if restricted, and writes an audit log entry."
        confirmLabel="Confirm Status Change"
        destructive={confirmStatus === "suspended" || confirmStatus === "disabled"}
      />
    </div>
  );
}
