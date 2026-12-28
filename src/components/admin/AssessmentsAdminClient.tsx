"use client";

import * as React from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import type { AssessmentDocument } from "@/lib/db/assessment-models";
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

export function AssessmentsAdminClient({ canWrite }: { canWrite: boolean }) {
  const [items, setItems] = React.useState<AssessmentDocument[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("");

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = statusFilter ? `?status=${encodeURIComponent(statusFilter)}` : "";
      const res = await fetch(`/api/admin/assessments${qs}`);
      if (!res.ok) throw new Error("Failed to load assessments");
      const data = await res.json();
      setItems(data.items ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load assessments");
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  React.useEffect(() => {
    void load();
  }, [load]);

  const filtered = items.filter(
    (a) =>
      !search.trim() ||
      a.title.toLowerCase().includes(search.toLowerCase()) ||
      a.programId.toLowerCase().includes(search.toLowerCase())
  );

  const columns: TableColumn<AssessmentDocument>[] = [
    {
      key: "title",
      header: "Assessment",
      render: (a) => (
        <div>
          <Link
            href={`/admin/assessments/${a.id}`}
            className="font-medium text-charcoal hover:text-gold-700 underline-offset-2 hover:underline"
          >
            {a.title}
          </Link>
          <div className="text-xs text-neutral-gray">
            {a.assessmentType.replace(/_/g, " ")} · {a.programId} · {a.academicLevelId}
          </div>
        </div>
      ),
    },
    {
      key: "score",
      header: "Score / Weight",
      render: (a) => (
        <span className="text-sm text-charcoal">
          Max {a.maxScore} (Pass {a.passingScore}) · {a.weight}%
        </span>
      ),
    },
    {
      key: "date",
      header: "Date",
      render: (a) => <span className="text-sm text-neutral-gray">{a.assessmentDate}</span>,
    },
    {
      key: "status",
      header: "Status",
      render: (a) => (
        <Badge variant={a.status === "published" || a.status === "open" ? "success" : "default"}>
          {a.status}
        </Badge>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <Input
            placeholder="Search assessments..."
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
              { value: "open", label: "Open" },
              { value: "closed", label: "Closed" },
              { value: "completed", label: "Completed" },
              { value: "archived", label: "Archived" },
            ]}
            className="w-44"
          />
        </div>
        {canWrite && (
          <Link href="/admin/assessments/new">
            <Button>
              <Plus className="mr-1.5 h-4 w-4" />
              New Assessment
            </Button>
          </Link>
        )}
      </div>

      {loading ? (
        <LoadingState label="Loading institutional assessments..." />
      ) : error ? (
        <ErrorState title="Could not load assessments" description={error} onRetry={load} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No assessments configured"
          description="Create an institutional assessment or class evaluation to begin tracking student performance."
        />
      ) : (
        <Card padding="none">
          <Table columns={columns} data={filtered} keyExtractor={(a) => a.id} />
        </Card>
      )}
    </div>
  );
}
