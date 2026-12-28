"use client";

import * as React from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import type { DigitalCourseDocument } from "@/lib/db/lms-models";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Input,
  LoadingState,
  Select,
  Table,
  type TableColumn,
} from "@/components/ui";

export function CoursesAdminClient({ canWrite }: { canWrite: boolean }) {
  const [items, setItems] = React.useState<DigitalCourseDocument[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("");

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = statusFilter ? `?status=${encodeURIComponent(statusFilter)}` : "";
      const res = await fetch(`/api/admin/courses${qs}`);
      if (!res.ok) throw new Error("Failed to load digital courses");
      const data = await res.json();
      setItems(data.items ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load courses");
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  React.useEffect(() => {
    void load();
  }, [load]);

  const filtered = items.filter(
    (c) =>
      !search.trim() ||
      c.title.en.toLowerCase().includes(search.toLowerCase()) ||
      c.title.es.toLowerCase().includes(search.toLowerCase()) ||
      c.code.toLowerCase().includes(search.toLowerCase())
  );

  const columns: TableColumn<DigitalCourseDocument>[] = [
    {
      key: "title",
      header: "Course",
      render: (c) => (
        <div>
          <Link
            href={`/admin/courses/${c.id}`}
            className="font-medium text-charcoal hover:text-gold-700 hover:underline"
          >
            {c.code} — {c.title.en || c.title.es}
          </Link>
          <div className="text-xs text-neutral-gray">
            {c.programId} · {c.academicLevelId} · {c.language.toUpperCase()} · {c.modality}
          </div>
        </div>
      ),
    },
    {
      key: "policy",
      header: "Access Policy",
      render: (c) => (
        <span className="text-xs text-neutral-gray">
          {c.accessPolicy.replace(/_/g, " ")}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (c) => (
        <Badge variant={c.status === "published" ? "success" : "default"}>
          {c.status}
        </Badge>
      ),
    },
    {
      key: "actions",
      header: "Manage",
      render: (c) => (
        <div className="flex gap-3 text-xs">
          <Link href={`/admin/courses/${c.id}`} className="text-gold-700 hover:underline">
            Details
          </Link>
          <Link
            href={`/admin/courses/${c.id}/modules`}
            className="text-gold-700 hover:underline"
          >
            Modules
          </Link>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-3">
          <Input
            placeholder="Search courses by title or code..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-64"
          />
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            options={[
              { value: "", label: "All statuses" },
              { value: "draft", label: "Draft" },
              { value: "published", label: "Published" },
              { value: "archived", label: "Archived" },
            ]}
            className="w-40"
          />
        </div>
        {canWrite && (
          <Link href="/admin/courses/new">
            <Button>
              <Plus className="mr-1.5 h-4 w-4" />
              New Course
            </Button>
          </Link>
        )}
      </div>

      {loading ? (
        <LoadingState label="Loading digital courses..." />
      ) : error ? (
        <ErrorState title="Could not load courses" description={error} onRetry={load} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No digital courses configured"
          description="Create a digital course connected to an official academic program, level, and curriculum version."
        />
      ) : (
        <Card padding="none">
          <Table columns={columns} data={filtered} keyExtractor={(c) => c.id} />
        </Card>
      )}
    </div>
  );
}
