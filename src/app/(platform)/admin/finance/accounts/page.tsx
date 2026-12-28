import Link from "next/link";
import { requirePermission } from "@/lib/auth/server-auth";
import { listBillingAccounts } from "@/lib/db/repositories/finance.repository";
import { formatCents } from "@/lib/finance/billing-engine";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui";

export default async function AdminBillingAccountsPage() {
  await requirePermission("finance:read");
  const accounts = await listBillingAccounts();

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Finance & Billing"
        title="Student Billing Accounts"
        description="Track balances, responsible payers, next due dates, and account standing."
      />

      {accounts.length === 0 ? (
        <EmptyState
          title="No billing accounts created yet"
          description="Student billing accounts are initialized automatically when invoices are issued."
        />
      ) : (
        <div className="space-y-3">
          {accounts.map((acc) => (
            <Card key={acc.id}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <Link
                    href={`/admin/finance/accounts/${acc.studentId}`}
                    className="font-medium text-charcoal hover:text-gold-700 hover:underline"
                  >
                    Student {acc.studentId}
                  </Link>
                  <p className="text-xs text-neutral-gray">
                    Responsible Payer: {acc.responsiblePayerUid} ({acc.responsiblePayerType}) · Next due:{" "}
                    {acc.nextDueDate ?? "—"}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right text-sm">
                    <p className="font-semibold text-charcoal">
                      Balance: {formatCents(acc.outstandingBalanceCents, acc.currency)}
                    </p>
                    <p className="text-xs text-neutral-gray">
                      Paid: {formatCents(acc.totalPaidCents, acc.currency)}
                    </p>
                  </div>
                  <Badge variant={acc.status === "delinquent" ? "error" : "success"}>
                    {acc.status}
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
