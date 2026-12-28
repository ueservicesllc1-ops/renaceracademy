"use client";

import React, { useCallback, useEffect, useState } from "react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";
import { EmptyState } from "@/components/ui/EmptyState";
import type { PracticeLogDocument } from "@/lib/db/academic-operations-models";
import type { ClassAssignmentDocument } from "@/lib/db/operations-models";

export default function StudentPracticeLogPage() {
  const [logs, setLogs] = useState<PracticeLogDocument[]>([]);
  const [assignments, setAssignments] = useState<ClassAssignmentDocument[]>([]);
  const [classGroupId, setClassGroupId] = useState("");
  const [practiceDate, setPracticeDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [durationMinutes, setDurationMinutes] = useState("30");
  const [focusAreas, setFocusAreas] = useState("");
  const [studentNotes, setStudentNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/student/practice-logs");
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Failed to load practice logs");
      setLogs(json.items ?? []);
      const list: ClassAssignmentDocument[] = json.assignments ?? [];
      setAssignments(list);
      if (list.length > 0 && !classGroupId) {
        setClassGroupId(list[0].classGroupId);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load");
    }
  }, [classGroupId]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!classGroupId) {
      setError("Select an assigned class group first.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/student/practice-logs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          classGroupId,
          practiceDate,
          durationMinutes: Number(durationMinutes),
          focusAreas,
          studentNotes,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Could not save practice log");
      setFocusAreas("");
      setStudentNotes("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Practice Log"
        description="Record your instrument or vocal practice sessions and review constructive feedback from your teacher."
      />

      {error && (
        <Alert variant="error" title="Error">
          {error}
        </Alert>
      )}

      <Card className="p-5">
        <form onSubmit={handleSubmit} className="grid gap-3 md:grid-cols-4 items-end">
          <Select
            value={classGroupId}
            onChange={(e) => setClassGroupId(e.target.value)}
            options={
              assignments.length > 0
                ? assignments.map((a) => ({
                    value: a.classGroupId,
                    label: `${a.programId} (${a.classGroupId})`,
                  }))
                : [{ value: "", label: "No active class assignment" }]
            }
          />
          <Input
            type="date"
            required
            value={practiceDate}
            onChange={(e) => setPracticeDate(e.target.value)}
          />
          <Input
            type="number"
            min={5}
            max={360}
            required
            placeholder="Minutes"
            value={durationMinutes}
            onChange={(e) => setDurationMinutes(e.target.value)}
          />
          <Input
            required
            placeholder="Focus areas (e.g., Major scales, chord transitions)"
            value={focusAreas}
            onChange={(e) => setFocusAreas(e.target.value)}
          />
          <div className="md:col-span-3">
            <Input
              placeholder="Practice notes or questions for your teacher (optional)"
              value={studentNotes}
              onChange={(e) => setStudentNotes(e.target.value)}
            />
          </div>
          <Button type="submit" variant="gold" size="sm" disabled={saving || !classGroupId}>
            {saving ? "Saving..." : "Log Practice"}
          </Button>
        </form>
      </Card>

      {logs.length === 0 ? (
        <EmptyState
          title="No practice sessions logged yet"
          description="Use the form above after each practice session to track your consistency."
        />
      ) : (
        <Card className="divide-y divide-[#E7E5E0] p-0">
          {logs.map((log) => (
            <div key={log.id} className="p-4 text-sm space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-medium text-[#171717]">
                  {log.practiceDate} &bull; {log.durationMinutes} min &mdash; {log.focusAreas}
                </span>
                <span className="text-xs text-[#777777]">Class {log.classGroupId}</span>
              </div>
              {log.studentNotes && (
                <p className="text-xs text-[#555555]">My notes: {log.studentNotes}</p>
              )}
              {log.teacherFeedback && (
                <p className="text-xs font-medium text-[#9A7B47]">
                  Teacher feedback: {log.teacherFeedback}
                </p>
              )}
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}
