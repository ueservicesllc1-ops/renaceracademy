"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import type {
  AcademicLevelId,
  EnrollmentDocument,
  EnrollmentStatus,
  Modality,
} from "@/lib/db/models";
import {
  Badge,
  Button,
  Card,
  CardHeader,
  CardTitle,
  ErrorState,
  FormField,
  LoadingState,
  Select,
  Textarea,
  useNotifications,
} from "@/components/ui";

export function EnrollmentDetailClient({
  enrollmentId,
  canWrite,
}: {
  enrollmentId: string;
  canWrite: boolean;
}) {
  const { notify } = useNotifications();
  const [enrollment, setEnrollment] = React.useState<EnrollmentDocument | null>(
    null
  );
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [status, setStatus] = React.useState<EnrollmentStatus>("pending");
  const [level, setLevel] = React.useState<AcademicLevelId>("initiation");
  const [modality, setModality] = React.useState<Modality>("in_person");
  const [notes, setNotes] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  const loadEnrollment = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/enrollments/${enrollmentId}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Enrollment not found");
      const e: EnrollmentDocument = data.enrollment;
      setEnrollment(e);
      setStatus(e.enrollmentStatus);
      setLevel(e.academicLevelId);
      setModality(e.modality);
      setNotes(e.notes ?? "");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load enrollment");
    } finally {
      setLoading(false);
    }
  }, [enrollmentId]);

  React.useEffect(() => {
    loadEnrollment();
  }, [loadEnrollment]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/enrollments/${enrollmentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          enrollmentStatus: status,
          academicLevelId: level,
          modality,
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Update failed");
      setEnrollment(data.enrollment);
      notify({ tone: "success", title: "Enrollment updated" });
    } catch (err) {
      notify({
        tone: "error",
        title: "Update failed",
        message: err instanceof Error ? err.message : "Error",
      });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <Card padding="lg">
        <LoadingState variant="skeleton" label="Loading enrollment..." />
      </Card>
    );
  }
  if (error || !enrollment) {
    return (
      <ErrorState
        title="Unable to load enrollment"
        description={error ?? "Enrollment not found."}
        onRetry={loadEnrollment}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-eyebrow text-gold mb-1">Enrollment Record</p>
          <h1 className="font-display text-3xl font-medium text-charcoal">
            {enrollment.programId} · {enrollment.academicLevelId}
          </h1>
          <div className="mt-2 flex flex-wrap gap-2">
            <Badge variant="gold">{enrollment.enrollmentStatus}</Badge>
            <Badge variant="warning">Payment: {enrollment.paymentStatus}</Badge>
          </div>
        </div>
        <Link
          href="/admin/enrollments"
          className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-charcoal hover:text-gold"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Enrollments</span>
        </Link>
      </div>

      <Card padding="lg">
        <CardHeader>
          <CardTitle>Enrollment Details</CardTitle>
        </CardHeader>
        <dl className="mb-5 grid grid-cols-1 gap-3 border-b border-border-gray pb-5 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-xs uppercase text-neutral-gray">Student</dt>
            <dd>
              <Link
                href={`/admin/students/${enrollment.studentId}`}
                className="font-medium text-charcoal underline hover:text-gold"
              >
                {enrollment.studentId}
              </Link>
            </dd>
          </div>
          <div>
            <dt className="text-xs uppercase text-neutral-gray">Enrollment Date</dt>
            <dd>{new Date(enrollment.enrollmentDate).toLocaleDateString()}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase text-neutral-gray">Academic Period</dt>
            <dd>{enrollment.academicPeriodId ?? "Not assigned"}</dd>
          </div>
        </dl>

        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <FormField label="Enrollment Status" htmlFor="ed-en-st">
              <Select
                id="ed-en-st"
                disabled={!canWrite}
                value={status}
                onChange={(e) => setStatus(e.target.value as EnrollmentStatus)}
                options={[
                  { value: "pending", label: "Pending" },
                  { value: "active", label: "Active" },
                  { value: "completed", label: "Completed" },
                  { value: "withdrawn", label: "Withdrawn" },
                  { value: "cancelled", label: "Cancelled" },
                ]}
              />
            </FormField>
            <FormField label="Academic Level" htmlFor="ed-en-lvl">
              <Select
                id="ed-en-lvl"
                disabled={!canWrite}
                value={level}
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
            <FormField label="Modality" htmlFor="ed-en-mod">
              <Select
                id="ed-en-mod"
                disabled={!canWrite}
                value={modality}
                onChange={(e) => setModality(e.target.value as Modality)}
                options={[
                  { value: "in_person", label: "In-Person" },
                  { value: "online", label: "Online" },
                  { value: "hybrid", label: "Hybrid" },
                ]}
              />
            </FormField>
          </div>
          <FormField label="Administrative Notes" htmlFor="ed-en-notes">
            <Textarea
              id="ed-en-notes"
              rows={3}
              disabled={!canWrite}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </FormField>
          {canWrite && (
            <Button type="submit" variant="primary" size="md" isLoading={saving}>
              Save Enrollment
            </Button>
          )}
        </form>
      </Card>
    </div>
  );
}
