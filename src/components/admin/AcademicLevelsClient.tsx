"use client";

import * as React from "react";
import type { AcademicLevelDocument } from "@/lib/db/models";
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
  Textarea,
  useNotifications,
} from "@/components/ui";

type LevelWithCount = AcademicLevelDocument & { studentCount: number };

export function AcademicLevelsClient({ canWrite }: { canWrite: boolean }) {
  const { notify } = useNotifications();
  const [levels, setLevels] = React.useState<LevelWithCount[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [editing, setEditing] = React.useState<LevelWithCount | null>(null);
  const [order, setOrder] = React.useState(1);
  const [descEs, setDescEs] = React.useState("");
  const [descEn, setDescEn] = React.useState("");
  const [status, setStatus] = React.useState<"active" | "inactive">("active");
  const [saving, setSaving] = React.useState(false);

  const loadLevels = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/academic-levels");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load levels");
      setLevels(data.items ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load levels");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadLevels();
  }, [loadLevels]);

  const openEdit = (lvl: LevelWithCount) => {
    setEditing(lvl);
    setOrder(lvl.order);
    setDescEs(lvl.description.es);
    setDescEn(lvl.description.en);
    setStatus(lvl.status);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      const res = await fetch("/api/admin/academic-levels", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          levelId: editing.id,
          order: Number(order),
          descriptionEs: descEs,
          descriptionEn: descEn,
          status,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Update failed");
      notify({ tone: "success", title: "Academic level updated" });
      setEditing(null);
      loadLevels();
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

  return (
    <div className="space-y-6">
      <div>
        <p className="text-eyebrow text-gold mb-1">Academic Management</p>
        <h1 className="font-display text-3xl font-medium text-charcoal">
          Academic Levels
        </h1>
        <p className="mt-1 text-sm text-neutral-gray">
          Manage the five official progression levels (Initiation through Specialization).
        </p>
      </div>

      <Alert variant="info">
        Level identifiers are protected and cannot be deleted so student
        transcripts and historical enrollments remain consistent.
      </Alert>

      {loading ? (
        <Card padding="lg">
          <LoadingState variant="skeleton" label="Loading academic levels..." />
        </Card>
      ) : error ? (
        <ErrorState
          title="Unable to load academic levels"
          description={error}
          onRetry={loadLevels}
        />
      ) : levels.length === 0 ? (
        <EmptyState
          title="No academic levels seeded yet"
          description="Run the development seed script to initialize the five official academic levels."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {levels.map((lvl) => (
            <Card key={lvl.id} padding="md" className="flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-2xl text-gold">
                    0{lvl.order}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <Badge variant={lvl.status === "active" ? "success" : "warning"}>
                      {lvl.status}
                    </Badge>
                    <Badge variant="default">{lvl.studentCount} students</Badge>
                  </div>
                </div>
                <h2 className="mt-3 font-display text-xl font-medium text-charcoal">
                  {lvl.name.en}
                </h2>
                <p className="text-xs text-neutral-gray">{lvl.name.es}</p>
                <p className="mt-3 text-sm leading-relaxed text-neutral-gray">
                  {lvl.description.en}
                </p>
              </div>
              {canWrite && (
                <div className="mt-5 pt-3 border-t border-border-gray">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => openEdit(lvl)}
                  >
                    Edit Level
                  </Button>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={`Edit Level: ${editing?.name.en ?? ""}`}
        size="md"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Display Order" htmlFor="lvl-ord">
              <Input
                id="lvl-ord"
                type="number"
                min={1}
                max={20}
                value={order}
                onChange={(e) => setOrder(Number(e.target.value))}
              />
            </FormField>
            <FormField label="Status" htmlFor="lvl-st">
              <Select
                id="lvl-st"
                value={status}
                onChange={(e) => setStatus(e.target.value as "active" | "inactive")}
                options={[
                  { value: "active", label: "Active" },
                  { value: "inactive", label: "Inactive" },
                ]}
              />
            </FormField>
          </div>
          <FormField label="Description (Spanish)" htmlFor="lvl-des">
            <Textarea
              id="lvl-des"
              rows={2}
              value={descEs}
              onChange={(e) => setDescEs(e.target.value)}
            />
          </FormField>
          <FormField label="Description (English)" htmlFor="lvl-den">
            <Textarea
              id="lvl-den"
              rows={2}
              value={descEn}
              onChange={(e) => setDescEn(e.target.value)}
            />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={saving}>
              Save Level
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
