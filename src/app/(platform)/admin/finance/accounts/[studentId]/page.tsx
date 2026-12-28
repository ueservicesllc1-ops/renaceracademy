import Link from "next/link";
import { requirePermission } from "@/lib/auth/server-auth";
import {
  listInvoices,
  listPayments,
  listStudentDiscountAssignments,
  recalculateBillingAccount,
} from "@/lib/db/repositories/finance.repository";
import { formatCents } from "@/lib/finance/billing-engine";
import { Badge, Card, EmptyState, PageHeader, StatCard } from "@/components/ui";

export default async function AdminStudentBillingAccountPage({
  params,
}: {
  params: Promise<{ studentId: string }>;
}) {
  await requirePermission("finance:read");
  const { studentId } = await params;
  const [account, invoices, payments, discounts] = await Promise.all([
    recalculateBillingAccount(studentId),
    listInvoices({ studentId }),
    listPayments({ studentId }),
    listStudentDiscountAssignments({ studentId }),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <PageHeader
          eyebrow="Student Billing Account"
          title={`Account: ${studentId}`}
          description={`Responsible Payer: ${account.responsiblePayerUid} (${account.responsiblePayerType})`}
        />
        <Link href="/admin/finance/accounts" className="text-sm text-gold-700 hover:underline">
          ← Back to Accounts
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Outstanding Balance"
          value={formatCents(account.outstandingBalanceCents, account.currency)}
          helper={`Next due: ${account.nextDueDate ?? "None"}`}
          accent
        />
        <StatCard
          label="Total Paid"
          value={formatCents(account.totalPaidCents, account.currency)}
          helper={`${payments.length} confirmed transaction(s)`}
        />
        <StatCard
          label="Active Discounts / Scholarships"
          value={String(discounts.filter((d) => d.status === "active").length)}
          helper="Applied on eligible invoices"
        />
      </div>

      <Card>
        <h3 className="mb-3 font-serif text-lg text-charcoal">Invoices ({invoices.length})</h3>
        {invoices.length === 0 ? (
          <EmptyState title="No invoices" description="Issued invoices for this student appear here." />
        ) : (
          <div className="space-y-2 text-sm">
            {invoices.map((inv) => (
              <div
                key={inv.id}
                className="flex items-center justify-between rounded border border-border-gray p-3"
              >
                <Link
                  href={`/admin/finance/invoices/${inv.id}`}
                  className="font-medium text-charcoal hover:text-gold-700 hover:underline"
                >
                  {inv.invoiceNumber} ({inv.billingPeriod})
                </Link>
                <div className="flex items-center gap-3">
                  <span>{formatCents(inv.totalCents, inv.currency)}</span>
                  <Badge variant={inv.status === "paid" ? "success" : "default"}>
                    {inv.status}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
