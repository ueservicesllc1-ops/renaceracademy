"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import type { AuditLogDocument, Modality, TeacherDocument } from "@/lib/db/models";
import type { AccountStatus } from "@/lib/auth/roles";
import {
  Badge,
  Button,
  Card,
  CardHeader,
  CardTitle,
  ConfirmDialog,
  ErrorState,
  FormField,
  Input,
  LoadingState,
  Select,
  StatusIndicator,
  Textarea,
  useNotifications,
} from "@/components/ui";

export function TeacherDetailClient({
  teacherId,
  canEdit,
}: {
  teacherId: string;
  canEdit: boolean;
}) {
  const { notify } = useNotifications();
  const [teacher, setTeacher] = React.useState<TeacherDocument | null>(null);
  const [auditLogs, setAuditLogs] = React.useState<AuditLogDocument[]>([]);
  const [canViewAudit, setCanViewAudit] = React.useState(false);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [phone, setPhone] = React.useState("");
  const [biography, setBiography] = React.useState("");
  const [modality, setModality] = React.useState<Modality>("hybrid");
  const [employmentStatus, setEmploymentStatus] = React.useState<
    "pending" | "active" | "inactive"
  >("active");
  const [notes, setNotes] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [confirmStatus, setConfirmStatus] = React.useState<AccountStatus | null>(
    null
  );

  const loadTeacher = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/teachers/${teacherId}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load teacher");
      setTeacher(data.teacher);
      setAuditLogs(data.auditLogs ?? []);
      setCanViewAudit(Boolean(data.canViewAudit));
      setPhone(data.teacher.phone ?? "");
      setBiography(data.teacher.biography ?? "");
      setModality(data.teacher.modality);
      setEmploymentStatus(data.teacher.employmentStatus);
      setNotes(data.teacher.notes ?? "");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load teacher");
    } finally {
      setLoading(false);
    }
  }, [teacherId]);

  React.useEffect(() => {
    loadTeacher();
  }, [loadTeacher]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/teachers/${teacherId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: phone || null,
          biography,
          modality,
          employmentStatus,
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Update failed");
      setTeacher(data.teacher);
      notify({ tone: "success", title: "Teacher profile updated" });
      loadTeacher();
    } catch (err) {
      notify({
        tone: "error",
        title: "Update failed",
        message: err instanceof Error ? err.message : "Unable to update teacher",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleAccountStatus = async (status: AccountStatus) => {
    try {
      const res = await fetch(`/api/admin/teachers/${teacherId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accountStatus: status }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Status update failed");
      setTeacher(data.teacher);
      notify({ tone: "info", title: `Account marked ${status}` });
      loadTeacher();
    } catch (err) {
      notify({
        tone: "error",
        title: "Status update failed",
        message: err instanceof Error ? err.message : "Error",
      });
    }
  };

  if (loading) {
    return (
      <Card padding="lg">
        <LoadingState variant="skeleton" label="Loading teacher profile..." />
      </Card>
    );
  }
  if (error || !teacher) {
    return (
      <ErrorState
        title="Unable to load teacher"
        description={error ?? "Teacher not found."}
        onRetry={loadTeacher}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-eyebrow text-gold mb-1">{teacher.teacherCode}</p>
          <h1 className="font-display text-3xl font-medium text-charcoal">
            {teacher.fullName || teacher.email}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <StatusIndicator
              status={teacher.accountStatus === "active" ? "active" : "error"}
              label={`Account: ${teacher.accountStatus}`}
            />
            <Badge variant="gold">Teaching: {teacher.employmentStatus}</Badge>
          </div>
        </div>
        <Link
          href="/admin/teachers"
          className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-charcoal hover:text-gold"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Teacher Directory</span>
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <Card padding="lg">
            <CardHeader>
              <CardTitle>Professional & Contact Information</CardTitle>
            </CardHeader>
            <div className="mb-5 flex flex-wrap gap-1.5 border-b border-border-gray pb-4">
              {teacher.assignedProgramIds.map((p) => (
                <Badge key={p} variant="default">
                  {p}
                </Badge>
              ))}
            </div>
            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <FormField label="Phone" htmlFor="td-phone">
                  <Input
                    id="td-phone"
                    value={phone}
                    disabled={!canEdit}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </FormField>
                <FormField label="Modality" htmlFor="td-mod">
                  <Select
                    id="td-mod"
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
                <FormField label="Teaching Status" htmlFor="td-emp">
                  <Select
                    id="td-emp"
                    value={employmentStatus}
                    disabled={!canEdit}
                    onChange={(e) =>
                      setEmploymentStatus(
                        e.target.value as "pending" | "active" | "inactive"
                      )
                    }
                    options={[
                      { value: "active", label: "Active" },
                      { value: "pending", label: "Pending" },
                      { value: "inactive", label: "Inactive" },
                    ]}
                  />
                </FormField>
              </div>

              <FormField label="Biography" htmlFor="td-bio">
                <Textarea
                  id="td-bio"
                  rows={3}
                  disabled={!canEdit}
                  value={biography}
                  onChange={(e) => setBiography(e.target.value)}
                />
              </FormField>

              <FormField label="Administrative Notes" htmlFor="td-notes">
                <Textarea
                  id="td-notes"
                  rows={2}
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

        <div className="lg:col-span-4 space-y-6">
          <Card variant="ivory" padding="md">
            <CardHeader>
              <CardTitle>Account Status Control</CardTitle>
            </CardHeader>
            {canEdit && (
              <div className="flex flex-wrap gap-2">
                {teacher.accountStatus !== "active" && (
                  <Button size="sm" onClick={() => setConfirmStatus("active")}>
                    Activate
                  </Button>
                )}
                {teacher.accountStatus !== "suspended" && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setConfirmStatus("suspended")}
                  >
                    Suspend
                  </Button>
                )}
                {teacher.accountStatus !== "disabled" && (
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => setConfirmStatus("disabled")}
                  >
                    Disable
                  </Button>
                )}
              </div>
            )}
          </Card>

          {canViewAudit && (
            <Card padding="md">
              <CardHeader>
                <CardTitle>Audit History</CardTitle>
              </CardHeader>
              {auditLogs.length === 0 ? (
                <p className="text-xs text-neutral-gray">No activity recorded yet.</p>
              ) : (
                <ul className="divide-y divide-border-gray text-xs">
                  {auditLogs.map((l) => (
                    <li key={l.id} className="py-2">
                      <p className="text-charcoal">{l.summary}</p>
                      <p className="text-neutral-gray">
                        {new Date(l.createdAt).toLocaleString()}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(confirmStatus)}
        onClose={() => setConfirmStatus(null)}
        onConfirm={() => {
          if (confirmStatus) handleAccountStatus(confirmStatus);
        }}
        title={`Change teacher account status to "${confirmStatus ?? ""}"?`}
        description="This updates Firebase custom claims, revokes active sessions if restricted, and writes an audit log."
        destructive={confirmStatus === "suspended" || confirmStatus === "disabled"}
      />
    </div>
  );
}
