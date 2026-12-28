import Link from "next/link";
import { requirePermission } from "@/lib/auth/server-auth";
import {
  listScholarships,
  listStudentDiscountAssignments,
} from "@/lib/db/repositories/finance.repository";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui";

export default async function AdminScholarshipsPage() {
  await requirePermission("finance:read");
  const [scholarships, assignments] = await Promise.all([
    listScholarships(),
    listStudentDiscountAssignments(),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <PageHeader
          eyebrow="Finance & Billing"
          title="Institutional Scholarships"
          description="Approved scholarship programs and verified recipient assignments."
        />
        <Link
          href="/admin/finance/discounts"
          className="text-sm font-medium text-gold-700 hover:underline"
        >
          ← View Discounts
        </Link>
      </div>

      {scholarships.length === 0 ? (
        <EmptyState
          title="No scholarships configured"
          description="No scholarship programs or recipients have been created yet."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {scholarships.map((s) => (
            <Card key={s.id}>
              <div className="flex items-center justify-between">
                <h3 className="font-serif text-lg text-charcoal">
                  {s.code} — {s.name}
                </h3>
                <Badge variant="gold">
                  {s.type === "percentage" ? `${s.value}%` : `$${(s.value / 100).toFixed(2)}`}
                </Badge>
              </div>
              <p className="mt-1 text-xs text-neutral-gray">
                Authority: {s.approvalAuthority} · Start: {s.startDate}
              </p>
            </Card>
          ))}
        </div>
      )}

      <Card>
        <h3 className="mb-3 font-serif text-base text-charcoal">
          Scholarship Recipients ({assignments.filter((a) => a.sourceType === "scholarship").length})
        </h3>
        {assignments.filter((a) => a.sourceType === "scholarship").length === 0 ? (
          <EmptyState title="No scholarship recipients" description="Approved recipients appear here." />
        ) : (
          <div className="space-y-2 text-sm">
            {assignments
              .filter((a) => a.sourceType === "scholarship")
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
