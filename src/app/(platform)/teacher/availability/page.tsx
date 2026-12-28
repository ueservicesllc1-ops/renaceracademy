"use client";

import React, { useEffect, useState } from "react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Select } from "@/components/ui/Select";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";
import { DAY_NAMES, type DayOfWeek } from "@/lib/db/operations-models";
import type {
  TeacherBlockedDate,
  WeeklyAvailabilitySlot,
} from "@/lib/db/academic-operations-models";

const DAY_OPTIONS = DAY_NAMES.map((label, idx) => ({
  value: String(idx),
  label,
}));

export default function TeacherAvailabilityPage() {
  const [timeZone, setTimeZone] = useState("America/New_York");
  const [weeklySlots, setWeeklySlots] = useState<WeeklyAvailabilitySlot[]>([]);
  const [blockedDates, setBlockedDates] = useState<TeacherBlockedDate[]>([]);
  const [newDay, setNewDay] = useState("1");
  const [newStart, setNewStart] = useState("15:00");
  const [newEnd, setNewEnd] = useState("19:00");
  const [blockDate, setBlockDate] = useState("");
  const [blockReason, setBlockReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/teacher/availability")
      .then((r) => r.json())
      .then((json) => {
        if (json.availability) {
          setTimeZone(json.availability.timeZone || "America/New_York");
          setWeeklySlots(json.availability.weeklySlots ?? []);
          setBlockedDates(json.availability.blockedDates ?? []);
        }
      })
      .catch(() => setError("Failed to load availability"));
  }, []);

  function addSlot() {
    if (newEnd <= newStart) {
      setError("End time must be after start time.");
      return;
    }
    setError(null);
    setWeeklySlots((prev) => [
      ...prev,
      {
        dayOfWeek: Number(newDay) as DayOfWeek,
        startTime: newStart,
        endTime: newEnd,
      },
    ]);
  }

  function addBlockedDate() {
    if (!blockDate || blockReason.trim().length < 2) {
      setError("Provide both a date and a short reason.");
      return;
    }
    setError(null);
    setBlockedDates((prev) => [
      ...prev,
      { date: blockDate, reason: blockReason.trim() },
    ]);
    setBlockDate("");
    setBlockReason("");
  }

  async function saveAll() {
    setSaving(true);
    setError(null);
    setSaved(null);
    try {
      const res = await fetch("/api/teacher/availability", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ timeZone, weeklySlots, blockedDates }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Save failed");
      setSaved("Teaching availability saved and synced with scheduling conflict detection.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Teaching Availability"
        description="Declare your weekly teaching windows and blocked time-off dates so administration never double-books or schedules outside your availability."
      />

      {error && (
        <Alert variant="error" title="Error">
          {error}
        </Alert>
      )}
      {saved && (
        <Alert variant="success" title="Saved">
          {saved}
        </Alert>
      )}

      <Card className="p-5 space-y-4">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-[#171717]">
          Weekly Teaching Windows
        </h2>
        <div className="grid gap-3 md:grid-cols-4 items-end">
          <Select
            value={newDay}
            onChange={(e) => setNewDay(e.target.value)}
            options={DAY_OPTIONS}
          />
          <Input
            type="time"
            value={newStart}
            onChange={(e) => setNewStart(e.target.value)}
          />
          <Input
            type="time"
            value={newEnd}
            onChange={(e) => setNewEnd(e.target.value)}
          />
          <Button size="sm" variant="secondary" onClick={addSlot}>
            Add Window
          </Button>
        </div>

        {weeklySlots.length === 0 ? (
          <p className="text-xs text-[#777777]">
            No weekly windows added yet (unrestricted until configured).
          </p>
        ) : (
          <div className="divide-y divide-[#E7E5E0] text-sm">
            {weeklySlots.map((slot, idx) => (
              <div
                key={`${slot.dayOfWeek}-${slot.startTime}-${idx}`}
                className="flex items-center justify-between py-2"
              >
                <span>
                  {DAY_NAMES[slot.dayOfWeek]} &bull; {slot.startTime}–{slot.endTime}
                </span>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    setWeeklySlots((prev) => prev.filter((_, i) => i !== idx))
                  }
                >
                  Remove
                </Button>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card className="p-5 space-y-4">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-[#171717]">
          Blocked Time-Off Dates
        </h2>
        <div className="grid gap-3 md:grid-cols-3 items-end">
          <Input
            type="date"
            value={blockDate}
            onChange={(e) => setBlockDate(e.target.value)}
          />
          <Input
            placeholder="Reason (e.g., Concert travel, medical)"
            value={blockReason}
            onChange={(e) => setBlockReason(e.target.value)}
          />
          <Button size="sm" variant="secondary" onClick={addBlockedDate}>
            Add Blocked Date
          </Button>
        </div>

        {blockedDates.length > 0 && (
          <div className="divide-y divide-[#E7E5E0] text-sm">
            {blockedDates.map((b, idx) => (
              <div
                key={`${b.date}-${idx}`}
                className="flex items-center justify-between py-2"
              >
                <span>
                  <strong>{b.date}</strong> &mdash; {b.reason}
                </span>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    setBlockedDates((prev) => prev.filter((_, i) => i !== idx))
                  }
                >
                  Remove
                </Button>
              </div>
            ))}
          </div>
        )}
      </Card>

      <div className="flex justify-end">
        <Button variant="gold" disabled={saving} onClick={saveAll}>
          {saving ? "Saving..." : "Save Availability"}
        </Button>
      </div>
    </div>
  );
}
