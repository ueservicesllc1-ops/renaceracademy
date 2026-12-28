import Link from "next/link";
import { requirePermission } from "@/lib/auth/server-auth";
import { listInvoices } from "@/lib/db/repositories/finance.repository";
import { formatCents } from "@/lib/finance/billing-engine";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui";

export default async function StudentInvoicesPage() {
  const user = await requirePermission("invoices:read");
  const invoices = await listInvoices({ studentId: user.uid });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <PageHeader
          eyebrow="Student Finances"
          title="My Invoices"
          description="Issued enrollment and monthly tuition statements."
        />
        <Link href="/student/finances" className="text-sm text-gold-700 hover:underline">
          ← Back to Finances
        </Link>
      </div>

      {invoices.length === 0 ? (
        <EmptyState title="No invoices issued" description="Issued invoices will appear here." />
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
                  <div className="text-right text-sm">
                    <p className="font-semibold text-charcoal">
                      Total: {formatCents(inv.totalCents, inv.currency)}
                    </p>
                    <p className="text-xs text-neutral-gray">
                      Remaining: {formatCents(inv.outstandingBalanceCents, inv.currency)}
                    </p>
                  </div>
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
