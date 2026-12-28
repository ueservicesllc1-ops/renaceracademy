import Link from "next/link";
import { requirePermission } from "@/lib/auth/server-auth";
import { getFinanceReportSummary } from "@/lib/db/repositories/finance-reports.repository";
import { listPayments } from "@/lib/db/repositories/finance.repository";
import { formatCents } from "@/lib/finance/billing-engine";
import { Badge, Card, EmptyState, PageHeader, StatCard } from "@/components/ui";

export default async function AdminFinanceDashboardPage() {
  await requirePermission("finance:read");
  const [report, recentPayments] = await Promise.all([
    getFinanceReportSummary(),
    listPayments({ limit: 8 }),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <PageHeader
          eyebrow="Finance & Billing"
          title="Financial Administration Dashboard"
          description="Real-time confirmed collections, receivables, overdue invoices, and pending Zelle verifications."
        />
        <div className="flex flex-wrap gap-2">
          <Link
            href="/admin/finance/invoices"
            className="inline-flex h-10 items-center rounded-[2px] bg-charcoal px-4 text-xs font-semibold uppercase tracking-[0.12em] text-white"
          >
            Invoices
          </Link>
          <Link
            href="/admin/finance/payments"
            className="inline-flex h-10 items-center rounded-[2px] border border-charcoal px-4 text-xs font-semibold uppercase tracking-[0.12em] text-charcoal"
          >
            Zelle Queue ({report.pendingZelleVerificationsCount})
          </Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Confirmed Collections"
          value={formatCents(report.totalConfirmedCollectionsCents)}
          helper={`This month: ${formatCents(report.collectionsThisMonthCents)}`}
          accent
        />
        <StatCard
          label="Outstanding Receivables"
          value={formatCents(report.totalOutstandingReceivablesCents)}
          helper={`Total invoiced: ${formatCents(report.totalInvoicedCents)}`}
        />
        <StatCard
          label="Overdue Invoices"
          value={String(report.overdueInvoicesCount)}
          helper={`Overdue balance: ${formatCents(report.overdueAmountCents)}`}
        />
        <StatCard
          label="Pending Zelle Verification"
          value={String(report.pendingZelleVerificationsCount)}
          helper={`Unverified: ${formatCents(report.pendingZelleAmountCents)}`}
        />
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <h3 className="mb-3 font-serif text-lg text-charcoal">
            Payment Method Breakdown (Confirmed Only)
          </h3>
          <div className="space-y-2 text-sm">
            {Object.entries(report.paymentMethodBreakdown).map(([method, cents]) => (
              <div
                key={method}
                className="flex items-center justify-between border-b border-border-gray/60 py-1.5"
              >
                <span className="uppercase text-neutral-gray">{method.replace(/_/g, " ")}</span>
                <span className="font-medium text-charcoal">{formatCents(cents)}</span>
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <h3 className="mb-3 font-serif text-lg text-charcoal">Recent Confirmed Transactions</h3>
          {recentPayments.length === 0 ? (
            <EmptyState
              title="No confirmed transactions yet"
              description="Verified payments from Stripe, PayPal, Zelle, or manual entry will appear here."
            />
          ) : (
            <div className="space-y-2 text-sm">
              {recentPayments.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between rounded border border-border-gray p-3"
                >
                  <div>
                    <Link
                      href={`/admin/finance/payments/${p.id}`}
                      className="font-medium text-charcoal hover:text-gold-700 hover:underline"
                    >
                      {p.transactionNumber}
                    </Link>
                    <p className="text-xs text-neutral-gray">
                      {p.studentId} · {p.paymentMethod.toUpperCase()} · {p.paymentDate}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-charcoal">
                      {formatCents(p.amountCents, p.currency)}
                    </span>
                    <Badge variant="success">{p.status}</Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
