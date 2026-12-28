import Link from "next/link";
import { requirePermission } from "@/lib/auth/server-auth";
import {
  getFinancialSettings,
  listInvoices,
  listPayments,
  listStudentDiscountAssignments,
  recalculateBillingAccount,
} from "@/lib/db/repositories/finance.repository";
import { formatCents } from "@/lib/finance/billing-engine";
import { Card, EmptyState, PageHeader, StatCard } from "@/components/ui";
import { InvoicePaymentActionClient } from "@/components/finance/InvoicePaymentActionClient";

export default async function StudentFinancesPage() {
  const user = await requirePermission("invoices:read");
  const [account, invoices, payments, discounts, settings] = await Promise.all([
    recalculateBillingAccount(user.uid),
    listInvoices({ studentId: user.uid }),
    listPayments({ studentId: user.uid }),
    listStudentDiscountAssignments({ studentId: user.uid, activeOnly: true }),
    getFinancialSettings(),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <PageHeader
          eyebrow="Student Finances"
          title="My Financial Overview"
          description="View your account balance, open invoices, confirmed payments, and active discounts or scholarships."
        />
        <div className="flex gap-2">
          <Link
            href="/student/finances/invoices"
            className="inline-flex h-10 items-center rounded-[2px] border border-charcoal px-4 text-xs font-semibold uppercase tracking-[0.12em] text-charcoal"
          >
            All Invoices ({invoices.length})
          </Link>
          <Link
            href="/student/finances/payments"
            className="inline-flex h-10 items-center rounded-[2px] bg-charcoal px-4 text-xs font-semibold uppercase tracking-[0.12em] text-white"
          >
            Payment History ({payments.length})
          </Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Current Balance"
          value={formatCents(account.outstandingBalanceCents, account.currency)}
          helper={`Next due: ${account.nextDueDate ?? "None"}`}
          accent
        />
        <StatCard
          label="Total Paid"
          value={formatCents(account.totalPaidCents, account.currency)}
          helper={`${payments.length} confirmed payment(s)`}
        />
        <StatCard
          label="Active Scholarships / Discounts"
          value={String(discounts.length)}
          helper="Applied to eligible tuition"
        />
      </div>

      <InvoicePaymentActionClient
        invoices={invoices}
        zelleInstructions={settings.zelleInstructions}
      />

      {invoices.length === 0 && (
        <Card>
          <EmptyState
            title="No invoices on your account"
            description="Your enrollment and monthly tuition invoices will appear here once issued."
          />
        </Card>
      )}
    </div>
  );
}
