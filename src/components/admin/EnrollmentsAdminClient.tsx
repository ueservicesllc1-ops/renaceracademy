"use client";

import * as React from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import type {
  AcademicLevelId,
  EnrollmentDocument,
  EnrollmentStatus,
  Modality,
} from "@/lib/db/models";
import {
  Alert,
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
  Textarea,
  useNotifications,
  type TableColumn,
} from "@/components/ui";

export function EnrollmentsAdminClient({ canWrite }: { canWrite: boolean }) {
  const { notify } = useNotifications();
  const [items, setItems] = React.useState<EnrollmentDocument[]>([]);
  const [nextCursor, setNextCursor] = React.useState<string | null>(null);
  const [statusFilter, setStatusFilter] = React.useState("");
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [createOpen, setCreateOpen] = React.useState(false);
  const [studentId, setStudentId] = React.useState("");
  const [programId, setProgramId] = React.useState("piano");
  const [levelId, setLevelId] = React.useState<AcademicLevelId>("initiation");
  const [modality, setModality] = React.useState<Modality>("in_person");
  const [academicPeriodId, setAcademicPeriodId] = React.useState("");
  const [enrollmentStatus, setEnrollmentStatus] =
    React.useState<EnrollmentStatus>("pending");
  const [notes, setNotes] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);

  const loadEnrollments = React.useCallback(
    async (cursor?: string | null) => {
      if (!cursor) setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({ limit: "20" });
        if (statusFilter) params.set("status", statusFilter);
        if (cursor) params.set("cursor", cursor);
        const res = await fetch(`/api/admin/enrollments?${params.toString()}`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to load enrollments");
        setItems((prev) => (cursor ? [...prev, ...data.items] : data.items));
        setNextCursor(data.nextCursor ?? null);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load enrollments");
      } finally {
        setLoading(false);
      }
    },
    [statusFilter]
  );

  React.useEffect(() => {
    loadEnrollments(null);
  }, [loadEnrollments]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/enrollments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId: studentId.trim(),
          programId,
          academicLevelId: levelId,
          modality,
          academicPeriodId: academicPeriodId.trim() || null,
          enrollmentStatus,
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create enrollment");
      notify({
        tone: "success",
        title: "Enrollment created",
        message: "Payment status initialized as unpaid (pending Finance phase).",
      });
      setCreateOpen(false);
      setStudentId("");
      setNotes("");
      loadEnrollments(null);
    } catch (err) {
      notify({
        tone: "error",
        title: "Enrollment failed",
        message: err instanceof Error ? err.message : "Error",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const columns: TableColumn<EnrollmentDocument>[] = [
    {
      key: "id",
      header: "Enrollment",
      render: (r) => (
        <Link
          href={`/admin/enrollments/${r.id}`}
          className="font-medium text-charcoal hover:text-gold"
        >
          {r.id.slice(0, 12)}…
        </Link>
      ),
    },
    {
      key: "student",
      header: "Student ID",
      render: (r) => (
        <Link
          href={`/admin/students/${r.studentId}`}
          className="text-xs text-charcoal underline underline-offset-2 hover:text-gold"
        >
          {r.studentId}
        </Link>
      ),
    },
    { key: "program", header: "Program", render: (r) => <Badge variant="default">{r.programId}</Badge> },
    { key: "level", header: "Level", render: (r) => <span className="capitalize">{r.academicLevelId}</span> },
    { key: "status", header: "Status", render: (r) => <Badge variant="gold">{r.enrollmentStatus}</Badge> },
    { key: "payment", header: "Payment", render: (r) => <Badge variant="warning">{r.paymentStatus}</Badge> },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-eyebrow text-gold mb-1">Academic Management</p>
          <h1 className="font-display text-3xl font-medium text-charcoal">
            Enrollments
          </h1>
          <p className="mt-1 text-sm text-neutral-gray">
            Connect students to official academic programs and progression levels.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Select
            aria-label="Filter enrollments by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-44"
            options={[
              { value: "", label: "All Statuses" },
              { value: "pending", label: "Pending" },
              { value: "active", label: "Active" },
              { value: "completed", label: "Completed" },
              { value: "withdrawn", label: "Withdrawn" },
              { value: "cancelled", label: "Cancelled" },
            ]}
          />
          {canWrite && (
            <Button
              variant="primary"
              size="md"
              leftIcon={<Plus className="h-4 w-4" />}
              onClick={() => setCreateOpen(true)}
            >
              Create Enrollment
            </Button>
          )}
        </div>
      </div>

      <Alert variant="info">
        Enrollments are always initialized with <strong>paymentStatus: unpaid</strong>.
        Financial clearance requires a verified payment record in the upcoming
        Finance phase.
      </Alert>

      {loading ? (
        <Card padding="lg">
          <LoadingState variant="skeleton" label="Loading enrollments..." />
        </Card>
      ) : error ? (
        <ErrorState
          title="Unable to load enrollments"
          description={error}
          onRetry={() => loadEnrollments(null)}
        />
      ) : items.length === 0 ? (
        <EmptyState
          title="No enrollments recorded yet"
          description="Create an enrollment to link a registered student with an academic program and level."
        />
      ) : (
        <div className="space-y-4">
          <Table
            columns={columns}
            data={items}
            keyExtractor={(r) => r.id}
            caption="Student enrollments"
          />
          {nextCursor && (
            <div className="flex justify-center">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => loadEnrollments(nextCursor)}
              >
                Load More Enrollments
              </Button>
            </div>
          )}
        </div>
      )}

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Student Enrollment"
        size="md"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <FormField
            label="Student ID (UID)"
            htmlFor="en-stu"
            required
            hint="Use the student's Firestore document ID / UID."
          >
            <Input
              id="en-stu"
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
            />
          </FormField>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Program" htmlFor="en-prog">
              <Select
                id="en-prog"
                value={programId}
                onChange={(e) => setProgramId(e.target.value)}
                options={[
                  { value: "piano", label: "Piano & Keyboard" },
                  { value: "guitar", label: "Guitar" },
                  { value: "bass", label: "Electric Bass" },
                  { value: "drums", label: "Drums & Percussion" },
                  { value: "singing", label: "Singing" },
                  { value: "music-production", label: "Music Production" },
                ]}
              />
            </FormField>
            <FormField label="Academic Level" htmlFor="en-lvl">
              <Select
                id="en-lvl"
                value={levelId}
                onChange={(e) => setLevelId(e.target.value as AcademicLevelId)}
                options={[
                  { value: "initiation", label: "Initiation" },
                  { value: "beginner", label: "Beginner" },
                  { value: "intermediate", label: "Intermediate" },
                  { value: "advanced", label: "Advanced" },
                  { value: "specialization", label: "Specialization" },
                ]}
              />
            </FormField>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Modality" htmlFor="en-mod">
              <Select
                id="en-mod"
                value={modality}
                onChange={(e) => setModality(e.target.value as Modality)}
                options={[
                  { value: "in_person", label: "In-Person" },
                  { value: "online", label: "Online" },
                  { value: "hybrid", label: "Hybrid" },
                ]}
              />
            </FormField>
            <FormField label="Initial Status" htmlFor="en-st">
              <Select
                id="en-st"
                value={enrollmentStatus}
                onChange={(e) =>
                  setEnrollmentStatus(e.target.value as EnrollmentStatus)
                }
                options={[
                  { value: "pending", label: "Pending" },
                  { value: "active", label: "Active" },
                ]}
              />
            </FormField>
          </div>
          <FormField label="Academic Period (Optional)" htmlFor="en-per">
            <Input
              id="en-per"
              placeholder="e.g., 2027-TERM-1"
              value={academicPeriodId}
              onChange={(e) => setAcademicPeriodId(e.target.value)}
            />
          </FormField>
          <FormField label="Notes" htmlFor="en-notes">
            <Textarea
              id="en-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={submitting}>
              Create Enrollment
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
