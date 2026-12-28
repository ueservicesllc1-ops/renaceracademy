"use client";

import * as React from "react";
import { Plus } from "lucide-react";
import type {
  AcademicPeriodDocument,
  AcademicPeriodStatus,
} from "@/lib/db/academic-models";
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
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

type PeriodRow = AcademicPeriodDocument & { enrollmentCount: number };

export function AcademicPeriodsClient({ canWrite }: { canWrite: boolean }) {
  const { notify } = useNotifications();
  const [items, setItems] = React.useState<PeriodRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [createOpen, setCreateOpen] = React.useState(false);
  const [code, setCode] = React.useState("");
  const [name, setName] = React.useState("");
  const [startDate, setStartDate] = React.useState("");
  const [endDate, setEndDate] = React.useState("");
  const [regStart, setRegStart] = React.useState("");
  const [regEnd, setRegEnd] = React.useState("");
  const [status, setStatus] = React.useState<AcademicPeriodStatus>("draft");
  const [notes, setNotes] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  const [statusConfirm, setStatusConfirm] = React.useState<{
    period: PeriodRow;
    nextStatus: AcademicPeriodStatus;
  } | null>(null);

  const loadPeriods = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/academic-periods");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load periods");
      setItems(data.items ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load periods");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadPeriods();
  }, [loadPeriods]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/academic-periods", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: code.trim().toUpperCase(),
          name,
          startDate,
          endDate,
          registrationStartDate: regStart || null,
          registrationEndDate: regEnd || null,
          status,
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create period");
      notify({ tone: "success", title: "Academic period created" });
      setCreateOpen(false);
      setCode("");
      setName("");
      setStartDate("");
      setEndDate("");
      setRegStart("");
      setRegEnd("");
      setNotes("");
      loadPeriods();
    } catch (err) {
      notify({
        tone: "error",
        title: "Creation failed",
        message: err instanceof Error ? err.message : "Error",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async () => {
    if (!statusConfirm) return;
    try {
      const res = await fetch("/api/admin/academic-periods", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          periodId: statusConfirm.period.id,
          status: statusConfirm.nextStatus,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Status update failed");
      notify({
        tone: "info",
        title: `Period ${statusConfirm.period.code} is now ${statusConfirm.nextStatus}`,
      });
      loadPeriods();
    } catch (err) {
      notify({
        tone: "error",
        title: "Status change blocked",
        message: err instanceof Error ? err.message : "Error",
      });
    }
  };

  const columns: TableColumn<PeriodRow>[] = [
    {
      key: "period",
      header: "Academic Period",
      render: (r) => (
        <div>
          <p className="font-medium text-charcoal">{r.name}</p>
          <p className="text-xs text-neutral-gray">{r.code}</p>
        </div>
      ),
    },
    {
      key: "dates",
      header: "Term Dates",
      render: (r) => (
        <span className="text-xs text-charcoal">
          {r.startDate} → {r.endDate}
        </span>
      ),
    },
    {
      key: "enrollments",
      header: "Enrollments",
      render: (r) => <Badge variant="default">{r.enrollmentCount}</Badge>,
    },
    {
      key: "status",
      header: "Status",
      render: (r) => (
        <Badge variant={r.status === "active" ? "success" : "gold"}>
          {r.status}
        </Badge>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (r) =>
        canWrite ? (
          <div className="flex justify-end gap-2">
            {r.status !== "active" && r.status !== "completed" && (
              <Button
                variant="primary"
                size="sm"
                onClick={() =>
                  setStatusConfirm({ period: r, nextStatus: "active" })
                }
              >
                Activate
              </Button>
            )}
            {r.status === "active" && (
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  setStatusConfirm({ period: r, nextStatus: "completed" })
                }
              >
                Close
              </Button>
            )}
          </div>
        ) : null,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-eyebrow text-gold mb-1">Academic Management</p>
          <h1 className="font-display text-3xl font-medium text-charcoal">
            Academic Periods
          </h1>
          <p className="mt-1 text-sm text-neutral-gray">
            Configure academic terms, registration windows, and active period lifecycle.
          </p>
        </div>
        {canWrite && (
          <Button
            variant="primary"
            size="md"
            leftIcon={<Plus className="h-4 w-4" />}
            onClick={() => setCreateOpen(true)}
          >
            Create Academic Period
          </Button>
        )}
      </div>

      {loading ? (
        <Card padding="lg">
          <LoadingState variant="skeleton" label="Loading academic periods..." />
        </Card>
      ) : error ? (
        <ErrorState
          title="Unable to load academic periods"
          description={error}
          onRetry={loadPeriods}
        />
      ) : items.length === 0 ? (
        <EmptyState
          title="No academic periods configured yet"
          description="Create an official academic period with real start, end, and registration dates."
        />
      ) : (
        <Table
          columns={columns}
          data={items}
          keyExtractor={(r) => r.id}
          caption="Academic periods"
        />
      )}

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Academic Period"
        size="md"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Period Code" htmlFor="ap-code" required>
              <Input
                id="ap-code"
                placeholder="2027-SPRING"
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
            </FormField>
            <FormField label="Period Name" htmlFor="ap-name" required>
              <Input
                id="ap-name"
                placeholder="Spring Term 2027"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </FormField>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Start Date" htmlFor="ap-start" required>
              <Input
                id="ap-start"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </FormField>
            <FormField label="End Date" htmlFor="ap-end" required>
              <Input
                id="ap-end"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </FormField>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Registration Opens" htmlFor="ap-rs">
              <Input
                id="ap-rs"
                type="date"
                value={regStart}
                onChange={(e) => setRegStart(e.target.value)}
              />
            </FormField>
            <FormField label="Registration Closes" htmlFor="ap-re">
              <Input
                id="ap-re"
                type="date"
                value={regEnd}
                onChange={(e) => setRegEnd(e.target.value)}
              />
            </FormField>
          </div>
          <FormField label="Status" htmlFor="ap-st">
            <Select
              id="ap-st"
              value={status}
              onChange={(e) => setStatus(e.target.value as AcademicPeriodStatus)}
              options={[
                { value: "draft", label: "Draft" },
                { value: "scheduled", label: "Scheduled" },
                { value: "active", label: "Active" },
              ]}
            />
          </FormField>
          <FormField label="Notes" htmlFor="ap-notes">
            <Textarea
              id="ap-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={saving}>
              Create Period
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(statusConfirm)}
        onClose={() => setStatusConfirm(null)}
        onConfirm={handleStatusChange}
        title={`Set period "${statusConfirm?.period.code ?? ""}" to ${statusConfirm?.nextStatus ?? ""}?`}
        description="Only one academic period may be active at a time. Historical periods are always preserved."
      />
    </div>
  );
}
