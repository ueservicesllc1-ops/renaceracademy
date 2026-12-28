import { requirePermission } from "@/lib/auth/server-auth";
import { getFinanceReportSummary } from "@/lib/db/repositories/finance-reports.repository";
import { formatCents } from "@/lib/finance/billing-engine";
import { Alert, Card, PageHeader, StatCard } from "@/components/ui";

export default async function AdminFinancialReportsPage() {
  await requirePermission("finance_reports:read");
  const report = await getFinanceReportSummary();

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Finance & Billing"
        title="Financial Reports"
        description="Authoritative separation of invoiced totals, confirmed collections, receivables, pending Zelle proofs, and refunds."
      />

      <Alert variant="info" title="Revenue Accounting Rule">
        Confirmed Collections include strictly verified transactions. Unverified Zelle submissions and unpaid invoices are reported separately and never counted as collected revenue.
      </Alert>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Confirmed Collections"
          value={formatCents(report.totalConfirmedCollectionsCents)}
          helper={`This month: ${formatCents(report.collectionsThisMonthCents)}`}
          accent
        />
        <StatCard
          label="Invoiced Total"
          value={formatCents(report.totalInvoicedCents)}
          helper={`Outstanding: ${formatCents(report.totalOutstandingReceivablesCents)}`}
        />
        <StatCard
          label="Discounts Granted"
          value={formatCents(report.totalDiscountsGrantedCents)}
          helper={`Refunds recorded: ${formatCents(report.totalRefundsCents)}`}
        />
        <StatCard
          label="Pending Zelle Proofs"
          value={formatCents(report.pendingZelleAmountCents)}
          helper={`${report.pendingZelleVerificationsCount} awaiting review`}
        />
      </div>

      <Card>
        <h3 className="mb-3 font-serif text-lg text-charcoal">
          Invoiced Category Breakdown
        </h3>
        <div className="space-y-2 text-sm">
          <div className="flex justify-between border-b border-border-gray/60 py-1.5">
            <span className="text-neutral-gray">Enrollment Fees Invoiced</span>
            <span className="font-medium text-charcoal">
              {formatCents(report.enrollmentFeesInvoicedCents)}
            </span>
          </div>
          <div className="flex justify-between border-b border-border-gray/60 py-1.5">
            <span className="text-neutral-gray">Monthly Tuition Invoiced</span>
            <span className="font-medium text-charcoal">
              {formatCents(report.tuitionInvoicedCents)}
            </span>
          </div>
          <div className="flex justify-between py-1.5">
            <span className="text-neutral-gray">Overdue Receivables</span>
            <span className="font-medium text-charcoal">
              {formatCents(report.overdueAmountCents)} ({report.overdueInvoicesCount} invoices)
            </span>
          </div>
        </div>
      </Card>
    </div>
  );
}
