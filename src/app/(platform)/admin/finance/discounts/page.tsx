import Link from "next/link";
import { requirePermission } from "@/lib/auth/server-auth";
import {
  listDiscounts,
  listStudentDiscountAssignments,
} from "@/lib/db/repositories/finance.repository";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui";

export default async function AdminDiscountsPage() {
  await requirePermission("finance:read");
  const [discounts, assignments] = await Promise.all([
    listDiscounts(),
    listStudentDiscountAssignments(),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <PageHeader
          eyebrow="Finance & Billing"
          title="Discounts"
          description="Configured enrollment, family, and promotional tuition discounts."
        />
        <Link
          href="/admin/finance/scholarships"
          className="text-sm font-medium text-gold-700 hover:underline"
        >
          View Scholarships →
        </Link>
      </div>

      {discounts.length === 0 ? (
        <EmptyState
          title="No discounts configured"
          description="Use the discounts API or authorized finance workflows to define institutional discounts."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {discounts.map((d) => (
            <Card key={d.id}>
              <div className="flex items-center justify-between">
                <h3 className="font-serif text-lg text-charcoal">
                  {d.code} — {d.name}
                </h3>
                <Badge variant={d.status === "active" ? "success" : "default"}>
                  {d.type === "percentage" ? `${d.value}%` : `$${(d.value / 100).toFixed(2)}`}
                </Badge>
              </div>
              <p className="mt-1 text-xs text-neutral-gray">
                Category: {d.category} · Valid from {d.startDate}
                {d.endDate ? ` to ${d.endDate}` : ""}
              </p>
            </Card>
          ))}
        </div>
      )}

      <Card>
        <h3 className="mb-3 font-serif text-base text-charcoal">
          Active Student Assignments ({assignments.filter((a) => a.sourceType === "discount").length})
        </h3>
        {assignments.filter((a) => a.sourceType === "discount").length === 0 ? (
          <EmptyState title="No discount assignments" description="Assigned student discounts appear here." />
        ) : (
          <div className="space-y-2 text-sm">
            {assignments
              .filter((a) => a.sourceType === "discount")
              .map((a) => (
                <div key={a.id} className="flex justify-between rounded border border-border-gray p-3">
                  <span>
                    {a.studentId} — {a.name}
                  </span>
                  <Badge variant="success">{a.status}</Badge>
                </div>
              ))}
          </div>
        )}
      </Card>
    </div>
  );
}
