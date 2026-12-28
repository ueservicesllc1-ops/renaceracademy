"use client";

import * as React from "react";
import { Plus } from "lucide-react";
import type { Modality } from "@/lib/db/models";
import { DAY_NAMES, type ScheduleDocument } from "@/lib/db/operations-models";
import {
  Alert,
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
  Tabs,
  useNotifications,
  type TableColumn,
} from "@/components/ui";

export function SchedulesAdminClient({ canWrite }: { canWrite: boolean }) {
  const { notify } = useNotifications();
  const [items, setItems] = React.useState<ScheduleDocument[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [programFilter, setProgramFilter] = React.useState("");
  const [modalityFilter, setModalityFilter] = React.useState("");

  const [createOpen, setCreateOpen] = React.useState(false);
  const [classGroupId, setClassGroupId] = React.useState("");
  const [dayOfWeek, setDayOfWeek] = React.useState(1);
  const [startTime, setStartTime] = React.useState("16:00");
  const [endTime, setEndTime] = React.useState("17:00");
  const [startDate, setStartDate] = React.useState("");
  const [endDate, setEndDate] = React.useState("");
  const [modality, setModality] = React.useState<Modality>("in_person");
  const [classroomId, setClassroomId] = React.useState("");
  const [meetingUrl, setMeetingUrl] = React.useState("");
  const [conflictError, setConflictError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [cancelTarget, setCancelTarget] = React.useState<ScheduleDocument | null>(
    null
  );

  const loadSchedules = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (programFilter) params.set("programId", programFilter);
      if (modalityFilter) params.set("modality", modalityFilter);
      const res = await fetch(`/api/admin/schedules?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load schedules");
      setItems(data.items ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load schedules");
    } finally {
      setLoading(false);
    }
  }, [programFilter, modalityFilter]);

  React.useEffect(() => {
    loadSchedules();
  }, [loadSchedules]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setConflictError(null);
    setSaving(true);
    try {
      const res = await fetch("/api/admin/schedules", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          classGroupId: classGroupId.trim(),
          dayOfWeek: Number(dayOfWeek),
          startTime,
          endTime,
          startDate,
          endDate,
          modality,
          classroomId: modality === "online" ? null : classroomId.trim() || null,
          onlineMeetingUrl: meetingUrl.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setConflictError(data.error || "Schedule conflict or validation error");
        return;
      }
      notify({
        tone: "success",
        title: "Schedule created",
        message: "Verified conflict-free for teacher and classroom.",
      });
      setCreateOpen(false);
      setClassGroupId("");
      loadSchedules();
    } catch (err) {
      setConflictError(err instanceof Error ? err.message : "Error");
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = async () => {
    if (!cancelTarget) return;
    await fetch("/api/admin/schedules", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ scheduleId: cancelTarget.id }),
    });
    notify({ tone: "info", title: "Schedule cancelled" });
    loadSchedules();
  };

  const columns: TableColumn<ScheduleDocument>[] = [
    {
      key: "day",
      header: "Day & Time",
      render: (r) => (
        <div>
          <p className="font-medium text-charcoal">
            {DAY_NAMES[r.dayOfWeek]} · {r.startTime}–{r.endTime}
          </p>
          <p className="text-xs text-neutral-gray">
            {r.timeZone} · {r.startDate} → {r.endDate}
          </p>
        </div>
      ),
    },
    { key: "class", header: "Class Group", render: (r) => <span className="text-xs">{r.classGroupId}</span> },
    { key: "program", header: "Program", render: (r) => <Badge variant="default">{r.programId}</Badge> },
    { key: "location", header: "Location", render: (r) => <span className="text-xs">{r.modality === "online" ? "Online" : r.classroomId ?? "—"}</span> },
    { key: "status", header: "Status", render: (r) => <Badge variant={r.status === "active" ? "success" : "warning"}>{r.status}</Badge> },
    {
      key: "action",
      header: "Action",
      align: "right",
      render: (r) =>
        canWrite && r.status === "active" ? (
          <Button variant="outline" size="sm" onClick={() => setCancelTarget(r)}>
            Cancel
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
            Class Scheduling
          </h1>
          <p className="mt-1 text-sm text-neutral-gray">
            Conflict-checked recurring schedules using the institutional time zone.
          </p>
        </div>
        {canWrite && (
          <Button
            variant="primary"
            size="md"
            leftIcon={<Plus className="h-4 w-4" />}
            onClick={() => {
              setConflictError(null);
              setCreateOpen(true);
            }}
          >
            Create Schedule
          </Button>
        )}
      </div>

      <Card padding="md">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 max-w-xl">
          <Select
            aria-label="Filter schedules by program"
            value={programFilter}
            onChange={(e) => setProgramFilter(e.target.value)}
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
            aria-label="Filter schedules by modality"
            value={modalityFilter}
            onChange={(e) => setModalityFilter(e.target.value)}
            options={[
              { value: "", label: "All Modalities" },
              { value: "in_person", label: "In-Person" },
              { value: "online", label: "Online" },
              { value: "hybrid", label: "Hybrid" },
            ]}
          />
        </div>
      </Card>

      {loading ? (
        <Card padding="lg">
          <LoadingState variant="skeleton" label="Loading schedules..." />
        </Card>
      ) : error ? (
        <ErrorState
          title="Unable to load schedules"
          description={error}
          onRetry={loadSchedules}
        />
      ) : items.length === 0 ? (
        <EmptyState
          title="No schedules configured yet"
          description="Create a recurring schedule for an existing class group with automatic teacher and classroom conflict checking."
        />
      ) : (
        <Card padding="md">
          <Tabs
            tabs={[
              {
                id: "weekly",
                label: "Weekly Calendar",
                content: (
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-7">
                    {DAY_NAMES.map((dayName, dayIdx) => {
                      const dayItems = items.filter(
                        (s) => s.dayOfWeek === dayIdx && s.status === "active"
                      );
                      return (
                        <div
                          key={dayName}
                          className="rounded-[2px] border border-border-gray bg-ivory/50 p-3 min-h-36"
                        >
                          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-gold mb-2">
                            {dayName.slice(0, 3)}
                          </p>
                          {dayItems.length === 0 ? (
                            <p className="text-[11px] text-neutral-gray">No classes</p>
                          ) : (
                            <div className="space-y-2">
                              {dayItems.map((s) => (
                                <div
                                  key={s.id}
                                  className="rounded-[2px] border border-border-gray bg-white p-2 text-[11px]"
                                >
                                  <p className="font-semibold text-charcoal">
                                    {s.startTime}–{s.endTime}
                                  </p>
                                  <p className="text-neutral-gray truncate">
                                    {s.programId}
                                  </p>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ),
              },
              {
                id: "list",
                label: "List View",
                badge: items.length,
                content: (
                  <Table
                    columns={columns}
                    data={items}
                    keyExtractor={(r) => r.id}
                    caption="Class schedules"
                  />
                ),
              },
            ]}
          />
        </Card>
      )}

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Recurring Schedule"
        size="md"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          {conflictError && (
            <Alert variant="error" title="Schedule Conflict / Validation">
              {conflictError}
            </Alert>
          )}
          <FormField label="Class Group ID" htmlFor="sc-cg" required>
            <Input
              id="sc-cg"
              value={classGroupId}
              onChange={(e) => setClassGroupId(e.target.value)}
            />
          </FormField>
          <div className="grid grid-cols-3 gap-3">
            <FormField label="Day of Week" htmlFor="sc-day">
              <Select
                id="sc-day"
                value={String(dayOfWeek)}
                onChange={(e) => setDayOfWeek(Number(e.target.value))}
                options={DAY_NAMES.map((d, i) => ({ value: String(i), label: d }))}
              />
            </FormField>
            <FormField label="Start Time" htmlFor="sc-st" required>
              <Input
                id="sc-st"
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
              />
            </FormField>
            <FormField label="End Time" htmlFor="sc-et" required>
              <Input
                id="sc-et"
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
              />
            </FormField>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Start Date" htmlFor="sc-sd" required>
              <Input
                id="sc-sd"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </FormField>
            <FormField label="End Date" htmlFor="sc-ed" required>
              <Input
                id="sc-ed"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </FormField>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Modality" htmlFor="sc-mod">
              <Select
                id="sc-mod"
                value={modality}
                onChange={(e) => setModality(e.target.value as Modality)}
                options={[
                  { value: "in_person", label: "In-Person" },
                  { value: "online", label: "Online" },
                  { value: "hybrid", label: "Hybrid" },
                ]}
              />
            </FormField>
            {modality !== "online" && (
              <FormField label="Classroom ID" htmlFor="sc-rm" required>
                <Input
                  id="sc-rm"
                  value={classroomId}
                  onChange={(e) => setClassroomId(e.target.value)}
                />
              </FormField>
            )}
          </div>
          {modality !== "in_person" && (
            <FormField label="Online Meeting URL (Optional)" htmlFor="sc-url">
              <Input
                id="sc-url"
                type="url"
                placeholder="https://..."
                value={meetingUrl}
                onChange={(e) => setMeetingUrl(e.target.value)}
              />
            </FormField>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={saving}>
              Save Schedule
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        onConfirm={handleCancel}
        title="Cancel this recurring schedule?"
        description="Cancelled schedules cannot generate new sessions. Existing historical sessions remain preserved."
        destructive
      />
    </div>
  );
}
