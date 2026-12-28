"use client";

import * as React from "react";
import { ArrowDown, ArrowUp, Plus } from "lucide-react";
import type { TopicDocument, UnitDocument } from "@/lib/db/academic-models";
import {
  Badge,
  Button,
  Card,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorState,
  FormField,
  Input,
  LoadingState,
  Modal,
  Tabs,
  Textarea,
  useNotifications,
} from "@/components/ui";

export function UnitsTopicsClient({ canWrite }: { canWrite: boolean }) {
  const { notify } = useNotifications();
  const [units, setUnits] = React.useState<UnitDocument[]>([]);
  const [topics, setTopics] = React.useState<TopicDocument[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [createType, setCreateType] = React.useState<"unit" | "topic" | null>(
    null
  );
  const [curriculumId, setCurriculumId] = React.useState("");
  const [subjectId, setSubjectId] = React.useState("");
  const [unitId, setUnitId] = React.useState("");
  const [title, setTitle] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  const loadData = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/units-topics");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load units & topics");
      setUnits(data.units ?? []);
      setTopics(data.topics ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load data");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadData();
  }, [loadData]);

  const moveItem = async (
    entity: "unit" | "topic",
    index: number,
    direction: -1 | 1
  ) => {
    const orderedIds = (entity === "unit" ? units : topics).map((i) => i.id);
    const target = index + direction;
    if (target < 0 || target >= orderedIds.length) return;
    const [moved] = orderedIds.splice(index, 1);
    orderedIds.splice(target, 0, moved);
    try {
      const res = await fetch("/api/admin/units-topics", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entity, orderedIds }),
      });
      if (!res.ok) throw new Error("Reorder failed");
      notify({ tone: "success", title: `Reordered ${entity}s` });
      loadData();
    } catch {
      notify({ tone: "error", title: "Unable to reorder items" });
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createType) return;
    setSaving(true);
    try {
      const payload =
        createType === "unit"
          ? {
              entity: "unit",
              curriculumId: curriculumId.trim(),
              subjectId: subjectId.trim(),
              order: units.length + 1,
              title,
              description,
            }
          : {
              entity: "topic",
              unitId: unitId.trim(),
              subjectId: subjectId.trim(),
              order: topics.length + 1,
              title,
              description,
            };

      const res = await fetch("/api/admin/units-topics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Creation failed");
      notify({ tone: "success", title: `Created ${createType}` });
      setCreateType(null);
      setTitle("");
      setDescription("");
      loadData();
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

  if (loading) {
    return (
      <Card padding="lg">
        <LoadingState variant="skeleton" label="Loading units and topics..." />
      </Card>
    );
  }
  if (error) {
    return (
      <ErrorState
        title="Unable to load units and topics"
        description={error}
        onRetry={loadData}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-eyebrow text-gold mb-1">Curriculum Hierarchy</p>
          <h1 className="font-display text-3xl font-medium text-charcoal">
            Units &amp; Topics
          </h1>
          <p className="mt-1 text-sm text-neutral-gray">
            Organize and reorder curriculum units and topics while preserving stable IDs.
          </p>
        </div>
        {canWrite && (
          <div className="flex gap-2">
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<Plus className="h-4 w-4" />}
              onClick={() => setCreateType("topic")}
            >
              Add Topic
            </Button>
            <Button
              variant="primary"
              size="sm"
              leftIcon={<Plus className="h-4 w-4" />}
              onClick={() => setCreateType("unit")}
            >
              Add Unit
            </Button>
          </div>
        )}
      </div>

      <Card padding="md">
        <Tabs
          tabs={[
            {
              id: "units",
              label: "Curriculum Units",
              badge: units.length,
              content:
                units.length === 0 ? (
                  <EmptyState
                    title="No units created yet"
                    description="Add curriculum units linked to a curriculum and subject."
                  />
                ) : (
                  <div className="space-y-3">
                    {units.map((u, idx) => (
                      <Card key={u.id} variant="ivory" padding="md">
                        <div className="flex items-start justify-between gap-4">
                          <div>
                            <div className="flex items-center gap-2">
                              <Badge variant="gold">Unit 0{u.order}</Badge>
                              <Badge variant="default">
                                {u.estimatedDurationHours}h
                              </Badge>
                            </div>
                            <h3 className="mt-2 font-display text-xl font-medium text-charcoal">
                              {u.title}
                            </h3>
                            <p className="mt-1 text-xs text-neutral-gray">
                              Curriculum: {u.curriculumId} · Subject: {u.subjectId}
                            </p>
                          </div>
                          {canWrite && (
                            <div className="flex gap-1">
                              <Button
                                variant="secondary"
                                size="sm"
                                disabled={idx === 0}
                                onClick={() => moveItem("unit", idx, -1)}
                                aria-label="Move unit up"
                              >
                                <ArrowUp className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                variant="secondary"
                                size="sm"
                                disabled={idx === units.length - 1}
                                onClick={() => moveItem("unit", idx, 1)}
                                aria-label="Move unit down"
                              >
                                <ArrowDown className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          )}
                        </div>
                      </Card>
                    ))}
                  </div>
                ),
            },
            {
              id: "topics",
              label: "Unit Topics",
              badge: topics.length,
              content:
                topics.length === 0 ? (
                  <EmptyState
                    title="No topics created yet"
                    description="Add structured topics inside curriculum units."
                  />
                ) : (
                  <div className="space-y-3">
                    {topics.map((tp, idx) => (
                      <Card key={tp.id} variant="ivory" padding="md">
                        <div className="flex items-start justify-between gap-4">
                          <div>
                            <Badge variant="gold">Topic 0{tp.order}</Badge>
                            <h3 className="mt-2 font-display text-lg font-medium text-charcoal">
                              {tp.title}
                            </h3>
                            <p className="mt-1 text-xs text-neutral-gray">
                              Unit: {tp.unitId} · Subject: {tp.subjectId}
                            </p>
                          </div>
                          {canWrite && (
                            <div className="flex gap-1">
                              <Button
                                variant="secondary"
                                size="sm"
                                disabled={idx === 0}
                                onClick={() => moveItem("topic", idx, -1)}
                                aria-label="Move topic up"
                              >
                                <ArrowUp className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                variant="secondary"
                                size="sm"
                                disabled={idx === topics.length - 1}
                                onClick={() => moveItem("topic", idx, 1)}
                                aria-label="Move topic down"
                              >
                                <ArrowDown className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          )}
                        </div>
                      </Card>
                    ))}
                  </div>
                ),
            },
          ]}
        />
      </Card>

      <Modal
        open={Boolean(createType)}
        onClose={() => setCreateType(null)}
        title={createType === "unit" ? "Create Curriculum Unit" : "Create Unit Topic"}
        size="md"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          {createType === "unit" ? (
            <FormField label="Curriculum ID" htmlFor="ut-cur" required>
              <Input
                id="ut-cur"
                value={curriculumId}
                onChange={(e) => setCurriculumId(e.target.value)}
              />
            </FormField>
          ) : (
            <FormField label="Unit ID" htmlFor="ut-unit" required>
              <Input
                id="ut-unit"
                value={unitId}
                onChange={(e) => setUnitId(e.target.value)}
              />
            </FormField>
          )}
          <FormField label="Subject ID" htmlFor="ut-sub" required>
            <Input
              id="ut-sub"
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
            />
          </FormField>
          <FormField label="Title" htmlFor="ut-title" required>
            <Input
              id="ut-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </FormField>
          <FormField label="Description" htmlFor="ut-desc">
            <Textarea
              id="ut-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </FormField>
          <CardHeader className="border-b-0 pb-0 mb-0">
            <CardTitle className="sr-only">Actions</CardTitle>
          </CardHeader>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={() => setCreateType(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={saving}>
              Create {createType === "unit" ? "Unit" : "Topic"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
