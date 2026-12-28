"use client";

import * as React from "react";
import type { AdmissionDocument, AdmissionStatus } from "@/lib/db/models";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  FormField,
  LoadingState,
  Modal,
  Select,
  Table,
  Textarea,
  useNotifications,
  type TableColumn,
} from "@/components/ui";

export function AdmissionsAdminClient({ canWrite }: { canWrite: boolean }) {
  const { notify } = useNotifications();
  const [items, setItems] = React.useState<AdmissionDocument[]>([]);
  const [statusFilter, setStatusFilter] = React.useState("");
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [reviewing, setReviewing] = React.useState<AdmissionDocument | null>(null);
  const [nextStatus, setNextStatus] = React.useState<AdmissionStatus>("approved");
  const [reviewNotes, setReviewNotes] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  const loadAdmissions = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ limit: "25" });
      if (statusFilter) params.set("status", statusFilter);
      const res = await fetch(`/api/admin/admissions?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load admissions");
      setItems(data.items ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load admissions");
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  React.useEffect(() => {
    loadAdmissions();
  }, [loadAdmissions]);

  const handleReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewing) return;
    setSaving(true);
    try {
      const res = await fetch("/api/admin/admissions", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          admissionId: reviewing.id,
          status: nextStatus,
          reviewNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Review failed");
      notify({ tone: "success", title: "Admission status updated" });
      setReviewing(null);
      loadAdmissions();
    } catch (err) {
      notify({
        tone: "error",
        title: "Review failed",
        message: err instanceof Error ? err.message : "Error",
      });
    } finally {
      setSaving(false);
    }
  };

  const columns: TableColumn<AdmissionDocument>[] = [
    {
      key: "applicant",
      header: "Applicant",
      render: (r) => (
        <div>
          <p className="font-medium text-charcoal">{r.applicantName}</p>
          <p className="text-xs text-neutral-gray">{r.email}</p>
        </div>
      ),
    },
    { key: "program", header: "Program", render: (r) => <Badge variant="default">{r.programId}</Badge> },
    { key: "modality", header: "Modality", render: (r) => <span>{r.modality}</span> },
    { key: "status", header: "Status", render: (r) => <Badge variant="gold">{r.status}</Badge> },
    {
      key: "action",
      header: "Review",
      align: "right",
      render: (r) =>
        canWrite ? (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setReviewing(r);
              setNextStatus(r.status);
              setReviewNotes(r.reviewNotes);
            }}
          >
            Review
          </Button>
        ) : null,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-eyebrow text-gold mb-1">Academic Management</p>
          <h1 className="font-display text-3xl font-medium text-charcoal">
            Admissions Review
          </h1>
          <p className="mt-1 text-sm text-neutral-gray">
            Review formal student admission applications stored in Firestore.
          </p>
        </div>
        <Select
          aria-label="Filter admissions by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="sm:w-56"
          options={[
            { value: "", label: "All Statuses" },
            { value: "pending_review", label: "Pending Review" },
            { value: "approved", label: "Approved" },
            { value: "rejected", label: "Rejected" },
            { value: "info_required", label: "Additional Info Required" },
          ]}
        />
      </div>

      {loading ? (
        <Card padding="lg">
          <LoadingState variant="skeleton" label="Loading admissions..." />
        </Card>
      ) : error ? (
        <ErrorState
          title="Unable to load admissions"
          description={error}
          onRetry={loadAdmissions}
        />
      ) : items.length === 0 ? (
        <EmptyState
          title="No admission applications yet"
          description="Formal student admission applications submitted into the Firestore admissions collection will appear here for administrative review."
        />
      ) : (
        <Table
          columns={columns}
          data={items}
          keyExtractor={(r) => r.id}
          caption="Admission applications"
        />
      )}

      <Modal
        open={Boolean(reviewing)}
        onClose={() => setReviewing(null)}
        title={`Review Application: ${reviewing?.applicantName ?? ""}`}
        size="md"
      >
        <form onSubmit={handleReview} className="space-y-4">
          <FormField label="Decision Status" htmlFor="adm-st">
            <Select
              id="adm-st"
              value={nextStatus}
              onChange={(e) => setNextStatus(e.target.value as AdmissionStatus)}
              options={[
                { value: "pending_review", label: "Pending Review" },
                { value: "approved", label: "Approved" },
                { value: "info_required", label: "Additional Information Required" },
                { value: "rejected", label: "Rejected" },
              ]}
            />
          </FormField>
          <FormField label="Review Notes" htmlFor="adm-notes">
            <Textarea
              id="adm-notes"
              rows={3}
              value={reviewNotes}
              onChange={(e) => setReviewNotes(e.target.value)}
            />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={() => setReviewing(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={saving}>
              Save Decision
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
