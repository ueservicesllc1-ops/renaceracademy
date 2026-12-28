import Link from "next/link";
import { requirePermission } from "@/lib/auth/server-auth";
import {
  listPayments,
  listZelleSubmissions,
} from "@/lib/db/repositories/finance.repository";
import { formatCents } from "@/lib/finance/billing-engine";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui";

export default async function StudentPaymentsPage() {
  const user = await requirePermission("payments:read");
  const [payments, zelleSubmissions] = await Promise.all([
    listPayments({ studentId: user.uid }),
    listZelleSubmissions({ studentId: user.uid }),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <PageHeader
          eyebrow="Student Finances"
          title="My Payments & Zelle Submissions"
          description="Confirmed payment receipts and pending Zelle verification status."
        />
        <Link href="/student/finances" className="text-sm text-gold-700 hover:underline">
          ← Back to Finances
        </Link>
      </div>

      {zelleSubmissions.length > 0 && (
        <Card>
          <h3 className="mb-3 font-serif text-lg text-charcoal">Zelle Submissions</h3>
          <div className="space-y-2 text-sm">
            {zelleSubmissions.map((z) => (
              <div
                key={z.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded border border-border-gray p-3"
              >
                <div>
                  <p className="font-medium text-charcoal">
                    {formatCents(z.reportedAmountCents, z.currency)} · Ref: {z.zelleReference}
                  </p>
                  <p className="text-xs text-neutral-gray">Submitted {z.paymentDate}</p>
                </div>
                <Badge
                  variant={
                    z.status === "approved"
                      ? "success"
                      : z.status === "rejected"
                        ? "error"
                        : "warning"
                  }
                >
                  {z.status}
                </Badge>
              </div>
            ))}
          </div>
        </Card>
      )}

      <Card>
        <h3 className="mb-3 font-serif text-lg text-charcoal">Confirmed Payments</h3>
        {payments.length === 0 ? (
          <EmptyState
            title="No confirmed payments yet"
            description="Official payment records appear once verified by Stripe, PayPal, or administration."
          />
        ) : (
          <div className="space-y-2 text-sm">
            {payments.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between rounded border border-border-gray p-3"
              >
                <div>
                  <p className="font-medium text-charcoal">
                    {p.transactionNumber} ({p.paymentMethod.toUpperCase()})
                  </p>
                  <p className="text-xs text-neutral-gray">Date: {p.paymentDate}</p>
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
  );
}
