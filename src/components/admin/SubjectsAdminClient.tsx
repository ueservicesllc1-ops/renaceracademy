"use client";

import * as React from "react";
import Link from "next/link";
import { Plus, Search } from "lucide-react";
import type { SubjectDocument } from "@/lib/db/academic-models";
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
  Select,
  Table,
  Textarea,
  useNotifications,
  type TableColumn,
} from "@/components/ui";

export function SubjectsAdminClient({ canWrite }: { canWrite: boolean }) {
  const { notify } = useNotifications();
  const [items, setItems] = React.useState<SubjectDocument[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [search, setSearch] = React.useState("");
  const [programFilter, setProgramFilter] = React.useState("");

  const [createOpen, setCreateOpen] = React.useState(false);
  const [code, setCode] = React.useState("");
  const [nameEs, setNameEs] = React.useState("");
  const [nameEn, setNameEn] = React.useState("");
  const [programId, setProgramId] = React.useState("piano");
  const [levelId, setLevelId] = React.useState("beginner");
  const [isTransversalTheory, setIsTransversalTheory] = React.useState(false);
  const [required, setRequired] = React.useState(true);
  const [hours, setHours] = React.useState(12);
  const [description, setDescription] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  const loadSubjects = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (programFilter) params.set("programId", programFilter);
      const res = await fetch(`/api/admin/subjects?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load subjects");
      setItems(data.items ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load subjects");
    } finally {
      setLoading(false);
    }
  }, [search, programFilter]);

  React.useEffect(() => {
    const t = setTimeout(loadSubjects, 150);
    return () => clearTimeout(t);
  }, [loadSubjects]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/subjects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: code.trim().toUpperCase(),
          nameEs,
          nameEn,
          description,
          programId,
          academicLevelId: levelId,
          isTransversalTheory,
          required,
          estimatedDurationHours: Number(hours),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create subject");
      notify({ tone: "success", title: "Subject created" });
      setCreateOpen(false);
      setCode("");
      setNameEs("");
      setNameEn("");
      setDescription("");
      loadSubjects();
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

  const columns: TableColumn<SubjectDocument>[] = [
    {
      key: "subject",
      header: "Subject",
      render: (r) => (
        <div>
          <Link
            href={`/admin/subjects/${r.id}`}
            className="font-medium text-charcoal hover:text-gold"
          >
            {r.name.en}
          </Link>
          <p className="text-xs text-neutral-gray">
            {r.name.es} · {r.code}
          </p>
        </div>
      ),
    },
    {
      key: "program",
      header: "Program & Level",
      render: (r) => (
        <div className="flex flex-wrap gap-1.5">
          <Badge variant="default">{r.programId}</Badge>
          <Badge variant="default">{r.academicLevelId}</Badge>
          {r.isTransversalTheory && (
            <Badge variant="gold">Integrated Theory</Badge>
          )}
        </div>
      ),
    },
    {
      key: "type",
      header: "Requirement",
      render: (r) => (
        <span className="text-xs text-neutral-gray">
          {r.required ? "Required" : "Elective"} · {r.estimatedDurationHours}h
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (r) => (
        <Badge variant={r.status === "active" ? "success" : "warning"}>
          {r.status}
        </Badge>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-eyebrow text-gold mb-1">Academic Management</p>
          <h1 className="font-display text-3xl font-medium text-charcoal">
            Subjects
          </h1>
          <p className="mt-1 text-sm text-neutral-gray">
            Configure specialty subjects and transversal music theory components.
          </p>
        </div>
        {canWrite && (
          <Button
            variant="primary"
            size="md"
            leftIcon={<Plus className="h-4 w-4" />}
            onClick={() => setCreateOpen(true)}
          >
            Create Subject
          </Button>
        )}
      </div>

      <Card padding="md">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-gray" />
            <Input
              aria-label="Search subjects"
              placeholder="Search subject name or code..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select
            aria-label="Filter by program"
            value={programFilter}
            onChange={(e) => setProgramFilter(e.target.value)}
            options={[
              { value: "", label: "All Official Programs" },
              { value: "piano", label: "Piano & Keyboard" },
              { value: "guitar", label: "Guitar" },
              { value: "bass", label: "Electric Bass" },
              { value: "drums", label: "Drums & Percussion" },
              { value: "singing", label: "Singing" },
              { value: "music-production", label: "Music Production" },
            ]}
          />
        </div>
      </Card>

      {loading ? (
        <Card padding="lg">
          <LoadingState variant="skeleton" label="Loading subjects..." />
        </Card>
      ) : error ? (
        <ErrorState
          title="Unable to load subjects"
          description={error}
          onRetry={loadSubjects}
        />
      ) : items.length === 0 ? (
        <EmptyState
          title="No subjects configured yet"
          description="Create subjects tied to one of the six official academic programs."
        />
      ) : (
        <Table
          columns={columns}
          data={items}
          keyExtractor={(r) => r.id}
          caption="Academic subjects"
        />
      )}

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Academic Subject"
        size="lg"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <FormField label="Subject Code" htmlFor="sb-code" required>
              <Input
                id="sb-code"
                placeholder="PIA-TECH-101"
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
            </FormField>
            <FormField label="Program" htmlFor="sb-prog" required>
              <Select
                id="sb-prog"
                value={programId}
                onChange={(e) => setProgramId(e.target.value)}
                options={[
                  { value: "piano", label: "Piano & Keyboard" },
                  { value: "guitar", label: "Guitar" },
                  { value: "bass", label: "Electric Bass" },
                  { value: "drums", label: "Drums & Percussion" },
                  { value: "singing", label: "Singing" },
                  { value: "music-production", label: "Music Production" },
                ]}
              />
            </FormField>
            <FormField label="Academic Level" htmlFor="sb-lvl" required>
              <Select
                id="sb-lvl"
                value={levelId}
                onChange={(e) => setLevelId(e.target.value)}
                options={[
                  { value: "initiation", label: "Initiation" },
                  { value: "beginner", label: "Beginner" },
                  { value: "intermediate", label: "Intermediate" },
                  { value: "advanced", label: "Advanced" },
                  { value: "specialization", label: "Specialization" },
                ]}
              />
            </FormField>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Name (Spanish)" htmlFor="sb-nes" required>
              <Input
                id="sb-nes"
                value={nameEs}
                onChange={(e) => setNameEs(e.target.value)}
              />
            </FormField>
            <FormField label="Name (English)" htmlFor="sb-nen" required>
              <Input
                id="sb-nen"
                value={nameEn}
                onChange={(e) => setNameEn(e.target.value)}
              />
            </FormField>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <FormField label="Est. Duration (Hours)" htmlFor="sb-hrs">
              <Input
                id="sb-hrs"
                type="number"
                min={1}
                max={500}
                value={hours}
                onChange={(e) => setHours(Number(e.target.value))}
              />
            </FormField>
            <div className="flex items-end pb-2">
              <Checkbox
                label="Required Subject"
                checked={required}
                onChange={(e) => setRequired(e.target.checked)}
              />
            </div>
            <div className="flex items-end pb-2">
              <Checkbox
                label="Transversal Music Theory"
                checked={isTransversalTheory}
                onChange={(e) => setIsTransversalTheory(e.target.checked)}
              />
            </div>
          </div>
          <FormField label="Description" htmlFor="sb-desc">
            <Textarea
              id="sb-desc"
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
              Create Subject
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
