import Link from "next/link";
import {
  assertParentChildAccess,
  requirePermission,
} from "@/lib/auth/server-auth";
import {
  getFinancialSettings,
  listInvoices,
  listPayments,
  recalculateBillingAccount,
} from "@/lib/db/repositories/finance.repository";
import { formatCents } from "@/lib/finance/billing-engine";
import { PageHeader, StatCard } from "@/components/ui";
import { InvoicePaymentActionClient } from "@/components/finance/InvoicePaymentActionClient";

export default async function ParentChildFinancesPage({
  params,
}: {
  params: Promise<{ studentId: string }>;
}) {
  const user = await requirePermission("invoices:read");
  const { studentId } = await params;
  await assertParentChildAccess(user, studentId);

  const [account, invoices, payments, settings] = await Promise.all([
    recalculateBillingAccount(studentId),
    listInvoices({ studentId }),
    listPayments({ studentId }),
    getFinancialSettings(),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <PageHeader
          eyebrow="Family Portal — Finances"
          title={`Financial Overview (${studentId})`}
          description="Authorized family billing summary, open invoices, and payment options."
        />
        <Link
          href={`/parent/children/${studentId}/invoices`}
          className="inline-flex h-10 items-center rounded-[2px] border border-charcoal px-4 text-xs font-semibold uppercase tracking-[0.12em] text-charcoal"
        >
          View All Invoices ({invoices.length})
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
          helper={`${payments.length} confirmed payment(s)`}
        />
        <StatCard
          label="Account Status"
          value={account.status}
          helper={`Currency: ${account.currency}`}
        />
      </div>

      <InvoicePaymentActionClient
        invoices={invoices}
        zelleInstructions={settings.zelleInstructions}
      />
    </div>
  );
}
