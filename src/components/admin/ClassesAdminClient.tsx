"use client";

import * as React from "react";
import Link from "next/link";
import { Plus, Search } from "lucide-react";
import type { ClassGroupDocument } from "@/lib/db/operations-models";
import {
  Badge,
  Card,
  EmptyState,
  ErrorState,
  Input,
  LoadingState,
  Select,
  Table,
  type TableColumn,
} from "@/components/ui";

export function ClassesAdminClient({ canWrite }: { canWrite: boolean }) {
  const [items, setItems] = React.useState<ClassGroupDocument[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [search, setSearch] = React.useState("");
  const [programId, setProgramId] = React.useState("");
  const [status, setStatus] = React.useState("");

  const loadClasses = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (programId) params.set("programId", programId);
      if (status) params.set("status", status);
      const res = await fetch(`/api/admin/classes?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load classes");
      setItems(data.items ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load classes");
    } finally {
      setLoading(false);
    }
  }, [search, programId, status]);

  React.useEffect(() => {
    const t = setTimeout(loadClasses, 150);
    return () => clearTimeout(t);
  }, [loadClasses]);

  const columns: TableColumn<ClassGroupDocument>[] = [
    {
      key: "name",
      header: "Class Group",
      render: (r) => (
        <div>
          <Link
            href={`/admin/classes/${r.id}`}
            className="font-medium text-charcoal hover:text-gold"
          >
            {r.name}
          </Link>
          <p className="text-xs text-neutral-gray">
            {r.code} · Period: {r.academicPeriodId}
          </p>
        </div>
      ),
    },
    {
      key: "scope",
      header: "Program & Level",
      render: (r) => (
        <div className="flex flex-wrap gap-1.5">
          <Badge variant="default">{r.programId}</Badge>
          <Badge variant="default">{r.academicLevelId}</Badge>
        </div>
      ),
    },
    {
      key: "capacity",
      header: "Capacity",
      render: (r) => (
        <span className="text-xs font-semibold text-charcoal">
          {r.currentEnrolledCount} / {r.maxCapacity}
        </span>
      ),
    },
    {
      key: "modality",
      header: "Modality",
      render: (r) => <Badge variant="default">{r.modality}</Badge>,
    },
    {
      key: "status",
      header: "Status",
      render: (r) => (
        <Badge variant={r.status === "active" || r.status === "open" ? "success" : "gold"}>
          {r.status}
        </Badge>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-eyebrow text-gold mb-1">Class Operations</p>
          <h1 className="font-display text-3xl font-medium text-charcoal">
            Class Groups
          </h1>
          <p className="mt-1 text-sm text-neutral-gray">
            Manage organized teaching groups, assigned faculty, capacities, and rosters.
          </p>
        </div>
        {canWrite && (
          <Link
            href="/admin/classes/new"
            className="inline-flex h-10 items-center justify-center gap-2 rounded-[2px] bg-charcoal px-4 text-xs font-semibold uppercase tracking-[0.12em] text-white hover:bg-deep-black"
          >
            <Plus className="h-4 w-4" />
            <span>Create Class Group</span>
          </Link>
        )}
      </div>

      <Card padding="md">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-gray" />
            <Input
              aria-label="Search classes"
              placeholder="Search class name or code..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select
            aria-label="Filter by program"
            value={programId}
            onChange={(e) => setProgramId(e.target.value)}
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
            aria-label="Filter by status"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            options={[
              { value: "", label: "All Statuses" },
              { value: "draft", label: "Draft" },
              { value: "open", label: "Open" },
              { value: "active", label: "Active" },
              { value: "full", label: "Full" },
              { value: "completed", label: "Completed" },
              { value: "cancelled", label: "Cancelled" },
            ]}
          />
        </div>
      </Card>

      {loading ? (
        <Card padding="lg">
          <LoadingState variant="skeleton" label="Loading class groups..." />
        </Card>
      ) : error ? (
        <ErrorState
          title="Unable to load class groups"
          description={error}
          onRetry={loadClasses}
        />
      ) : items.length === 0 ? (
        <EmptyState
          title="No class groups created yet"
          description="Create a class group connecting an active program, level, period, authorized teacher, and curriculum."
        />
      ) : (
        <Table
          columns={columns}
          data={items}
          keyExtractor={(r) => r.id}
          caption="Class groups"
        />
      )}
    </div>
  );
}
