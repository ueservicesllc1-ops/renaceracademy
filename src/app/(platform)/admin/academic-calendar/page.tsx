"use client";

import React, { useCallback, useEffect, useState } from "react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Alert } from "@/components/ui/Alert";
import { EmptyState } from "@/components/ui/EmptyState";
import type {
  AcademicCalendarEventDocument,
  CalendarEventType,
} from "@/lib/db/academic-operations-models";

const EVENT_TYPE_OPTIONS: Array<{ value: CalendarEventType; label: string }> = [
  { value: "holiday", label: "Institutional Holiday" },
  { value: "closure", label: "Studio Closure / Blackout" },
  { value: "recital", label: "Recital / Concert" },
  { value: "exam_week", label: "Evaluation / Exam Week" },
  { value: "institutional", label: "Institutional Event" },
];

export default function AdminAcademicCalendarPage() {
  const [events, setEvents] = useState<AcademicCalendarEventDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [eventType, setEventType] = useState<CalendarEventType>("holiday");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [blocksRegularClasses, setBlocksRegularClasses] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/academic-calendar");
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Failed to load calendar");
      setEvents(json.items ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/academic-calendar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          eventType,
          startDate,
          endDate: endDate || startDate,
          blocksRegularClasses,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Could not create event");
      setTitle("");
      setStartDate("");
      setEndDate("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Create failed");
    } finally {
      setSaving(false);
    }
  }

  async function toggleStatus(evt: AcademicCalendarEventDocument) {
    const nextStatus = evt.status === "active" ? "cancelled" : "active";
    await fetch("/api/admin/academic-calendar", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: evt.id, status: nextStatus }),
    });
    await load();
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Academic Calendar & Blackout Dates"
        description="Holidays and studio closures marked as blocking are automatically skipped when generating recurring class sessions."
      />

      {error && (
        <Alert variant="error" title="Error">
          {error}
        </Alert>
      )}

      <Card className="p-5">
        <form onSubmit={handleCreate} className="grid gap-3 md:grid-cols-5 items-end">
          <div className="md:col-span-2">
            <label className="text-xs font-medium text-[#171717]">Event Title</label>
            <Input
              required
              placeholder="e.g., Thanksgiving Recess"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
          <div>
            <label className="text-xs font-medium text-[#171717]">Type</label>
            <Select
              value={eventType}
              onChange={(e) => setEventType(e.target.value as CalendarEventType)}
              options={EVENT_TYPE_OPTIONS}
            />
          </div>
          <div>
            <label className="text-xs font-medium text-[#171717]">Start Date</label>
            <Input
              type="date"
              required
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </div>
          <div>
            <label className="text-xs font-medium text-[#171717]">End Date</label>
            <Input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </div>
          <label className="flex items-center gap-2 text-xs text-[#171717] md:col-span-3">
            <input
              type="checkbox"
              checked={blocksRegularClasses}
              onChange={(e) => setBlocksRegularClasses(e.target.checked)}
            />
            Block regular recurring class session generation on these dates
          </label>
          <div className="md:col-span-2 flex justify-end">
            <Button type="submit" variant="gold" size="sm" disabled={saving}>
              {saving ? "Adding..." : "Add Calendar Event"}
            </Button>
          </div>
        </form>
      </Card>

      {loading ? (
        <Card className="p-6 text-sm text-[#777777]">Loading calendar...</Card>
      ) : events.length === 0 ? (
        <EmptyState
          title="No institutional calendar events yet"
          description="Add official academy holidays, recitals, or studio closures above."
        />
      ) : (
        <Card className="divide-y divide-[#E7E5E0] p-0">
          {events.map((evt) => (
            <div
              key={evt.id}
              className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm"
            >
              <div>
                <p className="font-medium text-[#171717]">{evt.title}</p>
                <p className="text-xs text-[#777777]">
                  {evt.startDate} to {evt.endDate} &bull; {evt.eventType}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {evt.blocksRegularClasses && (
                  <Badge variant="warning">Blocks Classes</Badge>
                )}
                <Badge variant={evt.status === "active" ? "success" : "default"}>
                  {evt.status}
                </Badge>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => toggleStatus(evt)}
                >
                  {evt.status === "active" ? "Cancel" : "Reactivate"}
                </Button>
              </div>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}
