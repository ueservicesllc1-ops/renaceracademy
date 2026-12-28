import Link from "next/link";
import {
  assertParentChildAccess,
  requirePermission,
} from "@/lib/auth/server-auth";
import { listInvoices } from "@/lib/db/repositories/finance.repository";
import { formatCents } from "@/lib/finance/billing-engine";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui";

export default async function ParentChildInvoicesPage({
  params,
}: {
  params: Promise<{ studentId: string }>;
}) {
  const user = await requirePermission("invoices:read");
  const { studentId } = await params;
  await assertParentChildAccess(user, studentId);

  const invoices = await listInvoices({ studentId });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <PageHeader
          eyebrow="Family Portal — Invoices"
          title={`Child Invoices (${studentId})`}
          description="Authorized billing statements for your linked student."
        />
        <Link
          href={`/parent/children/${studentId}/finances`}
          className="text-sm text-gold-700 hover:underline"
        >
          ← Back to Finances
        </Link>
      </div>

      {invoices.length === 0 ? (
        <EmptyState title="No invoices found" description="Issued invoices will appear here." />
      ) : (
        <div className="space-y-3">
          {invoices.map((inv) => (
            <Card key={inv.id}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-medium text-charcoal">
                    {inv.invoiceNumber} · {inv.billingPeriod}
                  </p>
                  <p className="text-xs text-neutral-gray">
                    Issued {inv.issueDate} · Due {inv.dueDate}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-semibold text-charcoal">
                    {formatCents(inv.totalCents, inv.currency)}
                  </span>
                  <Badge variant={inv.status === "paid" ? "success" : "default"}>
                    {inv.status.replace(/_/g, " ")}
                  </Badge>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
