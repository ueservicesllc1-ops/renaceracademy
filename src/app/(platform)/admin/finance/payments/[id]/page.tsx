import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePermission } from "@/lib/auth/server-auth";
import { getPaymentById } from "@/lib/db/repositories/finance.repository";
import { formatCents } from "@/lib/finance/billing-engine";
import { Alert, Badge, Card, PageHeader } from "@/components/ui";

export default async function AdminPaymentReceiptPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePermission("payments:read");
  const { id } = await params;
  const payment = await getPaymentById(id);
  if (!payment) notFound();

  const isOfficialReceiptEligible =
    payment.verificationStatus === "verified" &&
    (payment.status === "confirmed" || payment.status === "refunded");

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between print:hidden">
        <PageHeader
          eyebrow="Payment Receipt"
          title={payment.transactionNumber}
          description={`Method: ${payment.paymentMethod.toUpperCase()} · Date: ${payment.paymentDate}`}
        />
        <Link href="/admin/finance/payments" className="text-sm text-gold-700 hover:underline">
          ← Back to Payments
        </Link>
      </div>

      {!isOfficialReceiptEligible ? (
        <Alert variant="warning" title="Official Receipt Unavailable">
          Official payment receipts are issued strictly for verified, confirmed transactions.
        </Alert>
      ) : (
        <Card>
          <div className="flex items-start justify-between border-b border-border-gray pb-4">
            <div>
              <p className="font-serif text-xl tracking-wide text-charcoal">
                RENACER MUSIC ACADEMY
              </p>
              <p className="text-xs text-neutral-gray">
                Official Payment Receipt · {payment.transactionNumber}
              </p>
            </div>
            <Badge variant="success">{payment.status}</Badge>
          </div>
          <div className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
            <div>
              <p className="text-xs uppercase text-neutral-gray">Student</p>
              <p className="font-medium text-charcoal">{payment.studentId}</p>
            </div>
            <div>
              <p className="text-xs uppercase text-neutral-gray">Responsible Payer</p>
              <p className="font-medium text-charcoal">{payment.responsiblePayerUid}</p>
            </div>
            <div>
              <p className="text-xs uppercase text-neutral-gray">Invoice ID</p>
              <p className="font-medium text-charcoal">{payment.invoiceId}</p>
            </div>
            <div>
              <p className="text-xs uppercase text-neutral-gray">Provider Reference</p>
              <p className="font-medium text-charcoal">
                {payment.providerReference ?? "Manual Institutional Record"}
              </p>
            </div>
            <div>
              <p className="text-xs uppercase text-neutral-gray">Confirmed Amount</p>
              <p className="font-serif text-2xl text-charcoal">
                {formatCents(payment.amountCents, payment.currency)}
              </p>
            </div>
            <div>
              <p className="text-xs uppercase text-neutral-gray">Confirmed At</p>
              <p className="font-medium text-charcoal">
                {payment.confirmedAt?.slice(0, 10) ?? payment.paymentDate}
              </p>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}
