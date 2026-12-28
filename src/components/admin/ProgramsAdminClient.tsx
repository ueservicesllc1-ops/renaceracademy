"use client";

import * as React from "react";
import Link from "next/link";
import { Plus, Search } from "lucide-react";
import type { DepartmentId, ProgramDocument, ProgramStatus } from "@/lib/db/models";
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
  Table,
  Textarea,
  useNotifications,
  type TableColumn,
} from "@/components/ui";

export function ProgramsAdminClient({ canWrite }: { canWrite: boolean }) {
  const { notify } = useNotifications();
  const [items, setItems] = React.useState<ProgramDocument[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("");

  const [createOpen, setCreateOpen] = React.useState(false);
  const [code, setCode] = React.useState("");
  const [slug, setSlug] = React.useState("");
  const [departmentId, setDepartmentId] = React.useState<DepartmentId>("piano");
  const [nameEs, setNameEs] = React.useState("");
  const [nameEn, setNameEn] = React.useState("");
  const [descriptionEs, setDescriptionEs] = React.useState("");
  const [descriptionEn, setDescriptionEn] = React.useState("");
  const [status, setStatus] = React.useState<ProgramStatus>("draft");
  const [submitting, setSubmitting] = React.useState(false);

  const loadPrograms = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (statusFilter) params.set("status", statusFilter);
      const res = await fetch(`/api/admin/programs?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load programs");
      setItems(data.items ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load programs");
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  React.useEffect(() => {
    const t = setTimeout(loadPrograms, 150);
    return () => clearTimeout(t);
  }, [loadPrograms]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/programs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: code.trim().toUpperCase(),
          slug: slug.trim().toLowerCase(),
          departmentId,
          nameEs,
          nameEn,
          descriptionEs,
          descriptionEn,
          status,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create program");
      notify({ tone: "success", title: "Program created" });
      setCreateOpen(false);
      setCode("");
      setSlug("");
      setNameEs("");
      setNameEn("");
      setDescriptionEs("");
      setDescriptionEn("");
      loadPrograms();
    } catch (err) {
      notify({
        tone: "error",
        title: "Unable to create program",
        message: err instanceof Error ? err.message : "Error",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const columns: TableColumn<ProgramDocument>[] = [
    {
      key: "program",
      header: "Program",
      render: (r) => (
        <div>
          <Link
            href={`/admin/programs/${r.id}`}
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
      key: "department",
      header: "Department",
      render: (r) => <Badge variant="default">{r.departmentId}</Badge>,
    },
    {
      key: "modalities",
      header: "Modalities",
      render: (r) => (
        <span className="text-xs text-neutral-gray">
          {r.modalityOptions.join(", ")}
        </span>
      ),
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
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-eyebrow text-gold mb-1">Academic Management</p>
          <h1 className="font-display text-3xl font-medium text-charcoal">
            Academic Programs
          </h1>
          <p className="mt-1 text-sm text-neutral-gray">
            Manage official bilingual programs across the six approved departments.
          </p>
        </div>
        {canWrite && (
          <Button
            variant="primary"
            size="md"
            leftIcon={<Plus className="h-4 w-4" />}
            onClick={() => setCreateOpen(true)}
          >
            Create Program
          </Button>
        )}
      </div>

      <Alert variant="info">
        Institutional rule: Music Theory is integrated transversely across every
        specialty and is not an independent department. Music Direction and
        Worship Leadership are not offered in the initial phase.
      </Alert>

      <Card padding="md">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-gray" />
            <Input
              aria-label="Search programs"
              placeholder="Search program name, code, or slug..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            options={[
              { value: "", label: "All Statuses" },
              { value: "active", label: "Active" },
              { value: "draft", label: "Draft" },
              { value: "inactive", label: "Inactive" },
              { value: "archived", label: "Archived" },
            ]}
          />
        </div>
      </Card>

      {loading ? (
        <Card padding="lg">
          <LoadingState variant="skeleton" label="Loading programs..." />
        </Card>
      ) : error ? (
        <ErrorState
          title="Unable to load programs"
          description={error}
          onRetry={loadPrograms}
        />
      ) : items.length === 0 ? (
        <EmptyState
          title="No programs in Firestore yet"
          description="Run the development seed script or create an official program record to populate the catalog."
        />
      ) : (
        <Table
          columns={columns}
          data={items}
          keyExtractor={(r) => r.id}
          caption="Academic programs"
        />
      )}

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Academic Program"
        size="lg"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <FormField label="Program Code" htmlFor="pr-code" required>
              <Input
                id="pr-code"
                placeholder="RMA-PIANO"
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
            </FormField>
            <FormField label="Slug" htmlFor="pr-slug" required>
              <Input
                id="pr-slug"
                placeholder="piano"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
              />
            </FormField>
            <FormField label="Official Department" htmlFor="pr-dept" required>
              <Select
                id="pr-dept"
                value={departmentId}
                onChange={(e) => setDepartmentId(e.target.value as DepartmentId)}
                options={[
                  { value: "piano", label: "Piano" },
                  { value: "guitar", label: "Guitar" },
                  { value: "bass", label: "Electric Bass" },
                  { value: "drums", label: "Drums & Percussion" },
                  { value: "singing", label: "Singing" },
                  { value: "music_production", label: "Music Production" },
                ]}
              />
            </FormField>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Name (Spanish)" htmlFor="pr-nes" required>
              <Input
                id="pr-nes"
                value={nameEs}
                onChange={(e) => setNameEs(e.target.value)}
              />
            </FormField>
            <FormField label="Name (English)" htmlFor="pr-nen" required>
              <Input
                id="pr-nen"
                value={nameEn}
                onChange={(e) => setNameEn(e.target.value)}
              />
            </FormField>
          </div>
          <FormField label="Description (Spanish)" htmlFor="pr-des" required>
            <Textarea
              id="pr-des"
              rows={2}
              value={descriptionEs}
              onChange={(e) => setDescriptionEs(e.target.value)}
            />
          </FormField>
          <FormField label="Description (English)" htmlFor="pr-den" required>
            <Textarea
              id="pr-den"
              rows={2}
              value={descriptionEn}
              onChange={(e) => setDescriptionEn(e.target.value)}
            />
          </FormField>
          <FormField label="Initial Status" htmlFor="pr-st">
            <Select
              id="pr-st"
              value={status}
              onChange={(e) => setStatus(e.target.value as ProgramStatus)}
              options={[
                { value: "draft", label: "Draft" },
                { value: "active", label: "Active" },
                { value: "inactive", label: "Inactive" },
              ]}
            />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" size="sm" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={submitting}>
              Create Program
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
