"use client";

import * as React from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import type { TuitionPlanDocument } from "@/lib/db/finance-models";
import { formatCents } from "@/lib/finance/billing-engine";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  Table,
  type TableColumn,
} from "@/components/ui";

export function TuitionPlansAdminClient({ canManage }: { canManage: boolean }) {
  const [items, setItems] = React.useState<TuitionPlanDocument[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/finance/tuition-plans");
      if (!res.ok) throw new Error("Failed to load tuition plans");
      const data = await res.json();
      setItems(data.items ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load tuition plans");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  const columns: TableColumn<TuitionPlanDocument>[] = [
    {
      key: "name",
      header: "Plan",
      render: (p) => (
        <div>
          <Link
            href={`/admin/finance/tuition-plans/${p.id}`}
            className="font-medium text-charcoal hover:text-gold-700 hover:underline"
          >
            {p.code} — {p.name}
          </Link>
          <div className="text-xs text-neutral-gray">
            {p.programId} · {p.modality} · {p.billingFrequency}
          </div>
        </div>
      ),
    },
    {
      key: "enrollment",
      header: "Enrollment Fee",
      render: (p) => <span>{formatCents(p.enrollmentFeeCents, p.currency)}</span>,
    },
    {
      key: "monthly",
      header: "Monthly Tuition",
      render: (p) => (
        <span className="font-medium text-charcoal">
          {formatCents(p.monthlyTuitionCents, p.currency)}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (p) => (
        <Badge variant={p.status === "active" ? "success" : "default"}>
          {p.status}
        </Badge>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        {canManage && (
          <Link href="/admin/finance/tuition-plans/new">
            <Button>
              <Plus className="mr-1.5 h-4 w-4" />
              New Tuition Plan
            </Button>
          </Link>
        )}
      </div>

      {loading ? (
        <LoadingState label="Loading tuition plans..." />
      ) : error ? (
        <ErrorState title="Could not load plans" description={error} onRetry={load} />
      ) : items.length === 0 ? (
        <EmptyState
          title="No tuition plans configured"
          description="Configure official USD tuition plans per program and modality. No hardcoded prices are assumed."
        />
      ) : (
        <Card padding="none">
          <Table columns={columns} data={items} keyExtractor={(p) => p.id} />
        </Card>
      )}
    </div>
  );
}
