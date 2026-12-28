"use client";

import * as React from "react";
import { Plus } from "lucide-react";
import type { ClassroomDocument } from "@/lib/db/operations-models";
import {
  Badge,
  Button,
  Card,
  Checkbox,
  EmptyState,
  ErrorState,
  FormField,
  Input,
  LoadingState,
  Modal,
  Table,
  Textarea,
  useNotifications,
  type TableColumn,
} from "@/components/ui";

export function ClassroomsAdminClient({ canWrite }: { canWrite: boolean }) {
  const { notify } = useNotifications();
  const [items, setItems] = React.useState<ClassroomDocument[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [createOpen, setCreateOpen] = React.useState(false);
  const [name, setName] = React.useState("");
  const [location, setLocation] = React.useState("");
  const [maxCapacity, setMaxCapacity] = React.useState(6);
  const [equipmentText, setEquipmentText] = React.useState("");
  const [accessibilityNotes, setAccessibilityNotes] = React.useState("");
  const [isVirtual, setIsVirtual] = React.useState(false);
  const [description, setDescription] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  const loadRooms = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/classrooms");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load classrooms");
      setItems(data.items ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load classrooms");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadRooms();
  }, [loadRooms]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/classrooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          location,
          description,
          maxCapacity: Number(maxCapacity),
          equipment: equipmentText
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
          accessibilityNotes,
          isVirtual,
          status: "active",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Creation failed");
      notify({ tone: "success", title: "Classroom added" });
      setCreateOpen(false);
      setName("");
      setLocation("");
      setEquipmentText("");
      setDescription("");
      loadRooms();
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

  const toggleStatus = async (room: ClassroomDocument) => {
    const nextStatus = room.status === "active" ? "inactive" : "active";
    await fetch("/api/admin/classrooms", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ classroomId: room.id, status: nextStatus }),
    });
    notify({ tone: "info", title: `Classroom marked ${nextStatus}` });
    loadRooms();
  };

  const columns: TableColumn<ClassroomDocument>[] = [
    {
      key: "name",
      header: "Classroom / Studio",
      render: (r) => (
        <div>
          <p className="font-medium text-charcoal">{r.name}</p>
          <p className="text-xs text-neutral-gray">{r.location}</p>
        </div>
      ),
    },
    {
      key: "type",
      header: "Type",
      render: (r) => (
        <Badge variant={r.isVirtual ? "gold" : "default"}>
          {r.isVirtual ? "Virtual Room" : "Physical Studio"}
        </Badge>
      ),
    },
    { key: "cap", header: "Max Capacity", render: (r) => <span>{r.maxCapacity}</span> },
    {
      key: "status",
      header: "Status",
      render: (r) => (
        <Badge variant={r.status === "active" ? "success" : "warning"}>
          {r.status}
        </Badge>
      ),
    },
    {
      key: "action",
      header: "Control",
      align: "right",
      render: (r) =>
        canWrite ? (
          <Button variant="secondary" size="sm" onClick={() => toggleStatus(r)}>
            {r.status === "active" ? "Deactivate" : "Activate"}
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
            Classrooms &amp; Locations
          </h1>
          <p className="mt-1 text-sm text-neutral-gray">
            Configure physical music studios and virtual rooms with capacity enforcement.
          </p>
        </div>
        {canWrite && (
          <Button
            variant="primary"
            size="md"
            leftIcon={<Plus className="h-4 w-4" />}
            onClick={() => setCreateOpen(true)}
          >
            Add Classroom
          </Button>
        )}
      </div>

      {loading ? (
        <Card padding="lg">
          <LoadingState variant="skeleton" label="Loading classrooms..." />
        </Card>
      ) : error ? (
        <ErrorState
          title="Unable to load classrooms"
          description={error}
          onRetry={loadRooms}
        />
      ) : items.length === 0 ? (
        <EmptyState
          title="No classrooms registered yet"
          description="Add your real studio rooms or virtual locations to enable conflict-free class scheduling."
        />
      ) : (
        <Table
          columns={columns}
          data={items}
          keyExtractor={(r) => r.id}
          caption="Classrooms catalog"
        />
      )}

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Add Classroom / Location"
        size="md"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <FormField label="Classroom Name" htmlFor="rm-name" required>
            <Input
              id="rm-name"
              placeholder="Studio A — Piano Room"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </FormField>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Location / Building" htmlFor="rm-loc" required>
              <Input
                id="rm-loc"
                placeholder="Main Campus — Floor 1"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
              />
            </FormField>
            <FormField label="Max Capacity" htmlFor="rm-cap" required>
              <Input
                id="rm-cap"
                type="number"
                min={1}
                max={200}
                value={maxCapacity}
                onChange={(e) => setMaxCapacity(Number(e.target.value))}
              />
            </FormField>
          </div>
          <Checkbox
            label="Virtual Teaching Location (not a physical classroom)"
            checked={isVirtual}
            onChange={(e) => setIsVirtual(e.target.checked)}
          />
          <FormField
            label="Available Equipment"
            htmlFor="rm-eq"
            hint="Comma-separated"
          >
            <Input
              id="rm-eq"
              placeholder="Grand Piano, Music Stands, Audio Interface"
              value={equipmentText}
              onChange={(e) => setEquipmentText(e.target.value)}
            />
          </FormField>
          <FormField label="Accessibility Notes" htmlFor="rm-acc">
            <Input
              id="rm-acc"
              value={accessibilityNotes}
              onChange={(e) => setAccessibilityNotes(e.target.value)}
            />
          </FormField>
          <FormField label="Description" htmlFor="rm-desc">
            <Textarea
              id="rm-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={saving}>
              Save Classroom
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
