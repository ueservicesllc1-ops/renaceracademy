"use client";

import * as React from "react";
import type { ClassSessionDocument } from "@/lib/db/operations-models";
import {
  Badge,
  Button,
  Card,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorState,
  FormField,
  LoadingState,
  Modal,
  Select,
  Textarea,
  useNotifications,
} from "@/components/ui";

export function TeacherSessionsWorkspaceClient() {
  const { notify } = useNotifications();
  const [sessions, setSessions] = React.useState<ClassSessionDocument[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [selected, setSelected] = React.useState<ClassSessionDocument | null>(
    null
  );
  const [deliveryStatus, setDeliveryStatus] = React.useState<
    "not_started" | "partial" | "completed"
  >("not_started");
  const [contentCovered, setContentCovered] = React.useState("");
  const [recommendedPractice, setRecommendedPractice] = React.useState("");
  const [teacherNotes, setTeacherNotes] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  const loadSessions = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/teacher/operations");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load sessions");
      setSessions(data.sessions ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load sessions");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  const openWorkspace = (s: ClassSessionDocument) => {
    setSelected(s);
    setDeliveryStatus(s.deliveryStatus);
    setContentCovered(s.contentCovered);
    setRecommendedPractice(s.recommendedPractice);
    setTeacherNotes(s.teacherNotes);
  };

  const handleSaveNotes = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/teacher/sessions/${selected.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          deliveryStatus,
          contentCovered,
          recommendedPractice,
          teacherNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save session notes");
      notify({ tone: "success", title: "Session delivery notes saved" });
      setSelected(null);
      loadSessions();
    } catch (err) {
      notify({
        tone: "error",
        title: "Save failed",
        message: err instanceof Error ? err.message : "Error",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-eyebrow text-gold mb-1">Teacher Workspace</p>
        <h1 className="font-display text-3xl font-medium text-charcoal">
          Session Teaching Workspace
        </h1>
        <p className="mt-1 text-sm text-neutral-gray">
          Open an assigned session to record delivery notes, covered content, and
          recommended practice.
        </p>
      </div>

      {loading ? (
        <Card padding="lg">
          <LoadingState variant="skeleton" label="Loading sessions..." />
        </Card>
      ) : error ? (
        <ErrorState
          title="Unable to load sessions"
          description={error}
          onRetry={loadSessions}
        />
      ) : sessions.length === 0 ? (
        <EmptyState
          title="No assigned sessions yet"
          description="Generated sessions for your assigned classes will appear here."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {sessions.map((s) => (
            <Card key={s.id} padding="md">
              <CardHeader>
                <div>
                  <CardTitle>
                    {s.scheduledDate} · {s.startTime}–{s.endTime}
                  </CardTitle>
                  <p className="text-xs text-neutral-gray">
                    {s.programId} · {s.modality} ({s.timeZone})
                  </p>
                </div>
                <Badge variant="gold">{s.status}</Badge>
              </CardHeader>
              <div className="flex items-center justify-between gap-2 text-xs text-neutral-gray">
                <span>Delivery: {s.deliveryStatus}</span>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => openWorkspace(s)}
                >
                  Open Session Notes
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={`Session Workspace · ${selected?.scheduledDate ?? ""}`}
        size="lg"
      >
        <form onSubmit={handleSaveNotes} className="space-y-4">
          <FormField label="Lesson Delivery Progress" htmlFor="tw-del">
            <Select
              id="tw-del"
              value={deliveryStatus}
              onChange={(e) =>
                setDeliveryStatus(
                  e.target.value as "not_started" | "partial" | "completed"
                )
              }
              options={[
                { value: "not_started", label: "Not Started" },
                { value: "partial", label: "Partially Completed" },
                { value: "completed", label: "Completed" },
              ]}
            />
          </FormField>
          <FormField label="Content Actually Covered" htmlFor="tw-cov">
            <Textarea
              id="tw-cov"
              rows={3}
              value={contentCovered}
              onChange={(e) => setContentCovered(e.target.value)}
            />
          </FormField>
          <FormField label="Recommended Student Practice" htmlFor="tw-pr">
            <Textarea
              id="tw-pr"
              rows={2}
              value={recommendedPractice}
              onChange={(e) => setRecommendedPractice(e.target.value)}
            />
          </FormField>
          <FormField label="Teacher Follow-Up Notes" htmlFor="tw-notes">
            <Textarea
              id="tw-notes"
              rows={2}
              value={teacherNotes}
              onChange={(e) => setTeacherNotes(e.target.value)}
            />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={() => setSelected(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={saving}>
              Save Session Notes
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
