"use client";

import * as React from "react";
import { CalendarPlus } from "lucide-react";
import type {
  ClassSessionDocument,
  ClassSessionStatus,
} from "@/lib/db/operations-models";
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
  useNotifications,
  type TableColumn,
} from "@/components/ui";

export function ClassSessionsAdminClient({ canWrite }: { canWrite: boolean }) {
  const { notify } = useNotifications();
  const [items, setItems] = React.useState<ClassSessionDocument[]>([]);
  const [statusFilter, setStatusFilter] = React.useState("");
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [genOpen, setGenOpen] = React.useState(false);
  const [scheduleId, setScheduleId] = React.useState("");
  const [rangeStart, setRangeStart] = React.useState("");
  const [rangeEnd, setRangeEnd] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  const loadSessions = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ limit: "40" });
      if (statusFilter) params.set("status", statusFilter);
      const res = await fetch(`/api/admin/class-sessions?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load sessions");
      setItems(data.items ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load sessions");
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  React.useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/class-sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scheduleId: scheduleId.trim(),
          rangeStart,
          rangeEnd,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Generation failed");
      notify({
        tone: "success",
        title: "Sessions generated (idempotent)",
        message: `Created ${data.createdCount} new sessions (${data.skippedExistingCount} existing skipped).`,
      });
      setGenOpen(false);
      loadSessions();
    } catch (err) {
      notify({
        tone: "error",
        title: "Generation failed",
        message: err instanceof Error ? err.message : "Error",
      });
    } finally {
      setSaving(false);
    }
  };

  const updateStatus = async (sessionId: string, status: ClassSessionStatus) => {
    await fetch("/api/admin/class-sessions", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId, status }),
    });
    notify({ tone: "info", title: `Session marked ${status}` });
    loadSessions();
  };

  const columns: TableColumn<ClassSessionDocument>[] = [
    {
      key: "date",
      header: "Date & Time",
      render: (r) => (
        <div>
          <p className="font-medium text-charcoal">
            {r.scheduledDate} · {r.startTime}–{r.endTime}
          </p>
          <p className="text-xs text-neutral-gray">{r.timeZone}</p>
        </div>
      ),
    },
    { key: "class", header: "Class & Program", render: (r) => <span className="text-xs">{r.programId} ({r.classGroupId})</span> },
    { key: "modality", header: "Modality", render: (r) => <Badge variant="default">{r.modality}</Badge> },
    { key: "status", header: "Status", render: (r) => <Badge variant={r.status === "completed" ? "success" : "gold"}>{r.status}</Badge> },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (r) =>
        canWrite && r.status === "scheduled" ? (
          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => updateStatus(r.id, "rescheduled")}
            >
              Reschedule
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => updateStatus(r.id, "cancelled")}
            >
              Cancel
            </Button>
          </div>
        ) : null,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-eyebrow text-gold mb-1">Class Operations</p>
          <h1 className="font-display text-3xl font-medium text-charcoal">
            Class Sessions
          </h1>
          <p className="mt-1 text-sm text-neutral-gray">
            Idempotent session generation from active schedules, cancellations, and rescheduling.
          </p>
        </div>
        <div className="flex gap-2">
          <Select
            aria-label="Filter sessions by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-40"
            options={[
              { value: "", label: "All Statuses" },
              { value: "scheduled", label: "Scheduled" },
              { value: "confirmed", label: "Confirmed" },
              { value: "completed", label: "Completed" },
              { value: "cancelled", label: "Cancelled" },
              { value: "rescheduled", label: "Rescheduled" },
            ]}
          />
          {canWrite && (
            <Button
              variant="primary"
              size="md"
              leftIcon={<CalendarPlus className="h-4 w-4" />}
              onClick={() => setGenOpen(true)}
            >
              Generate Sessions
            </Button>
          )}
        </div>
      </div>

      <Alert variant="info">
        Session generation uses deterministic IDs (<code>scheduleId_YYYY-MM-DD</code>)
        so running generation multiple times never creates duplicate sessions.
      </Alert>

      {loading ? (
        <Card padding="lg">
          <LoadingState variant="skeleton" label="Loading class sessions..." />
        </Card>
      ) : error ? (
        <ErrorState
          title="Unable to load class sessions"
          description={error}
          onRetry={loadSessions}
        />
      ) : items.length === 0 ? (
        <EmptyState
          title="No class sessions generated yet"
          description="Use 'Generate Sessions' with an active schedule ID and date range."
        />
      ) : (
        <Table
          columns={columns}
          data={items}
          keyExtractor={(r) => r.id}
          caption="Class sessions"
        />
      )}

      <Modal
        open={genOpen}
        onClose={() => setGenOpen(false)}
        title="Generate Recurring Class Sessions"
        size="sm"
      >
        <form onSubmit={handleGenerate} className="space-y-4">
          <FormField label="Schedule ID" htmlFor="gs-id" required>
            <Input
              id="gs-id"
              value={scheduleId}
              onChange={(e) => setScheduleId(e.target.value)}
            />
          </FormField>
          <FormField label="Range Start" htmlFor="gs-start" required>
            <Input
              id="gs-start"
              type="date"
              value={rangeStart}
              onChange={(e) => setRangeStart(e.target.value)}
            />
          </FormField>
          <FormField label="Range End" htmlFor="gs-end" required>
            <Input
              id="gs-end"
              type="date"
              value={rangeEnd}
              onChange={(e) => setRangeEnd(e.target.value)}
            />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={() => setGenOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={saving}>
              Generate
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
