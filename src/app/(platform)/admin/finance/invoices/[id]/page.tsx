import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePermission } from "@/lib/auth/server-auth";
import {
  getInvoiceById,
  listPayments,
} from "@/lib/db/repositories/finance.repository";
import { formatCents } from "@/lib/finance/billing-engine";
import { Badge, Card, PageHeader } from "@/components/ui";

export default async function AdminInvoiceDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePermission("invoices:read");
  const { id } = await params;
  const invoice = await getInvoiceById(id);
  if (!invoice) notFound();
  const payments = await listPayments({ invoiceId: id });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between print:hidden">
        <PageHeader
          eyebrow="Printable Invoice"
          title={invoice.invoiceNumber}
          description={`Issued ${invoice.issueDate} · Due ${invoice.dueDate}`}
        />
        <Link href="/admin/finance/invoices" className="text-sm text-gold-700 hover:underline">
          ← Back to Invoices
        </Link>
      </div>

      <Card>
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border-gray pb-4">
          <div>
            <p className="font-serif text-xl tracking-wide text-charcoal">
              RENACER MUSIC ACADEMY
            </p>
            <p className="text-xs text-neutral-gray">
              Official Institutional Invoice · {invoice.invoiceNumber}
            </p>
          </div>
          <Badge variant={invoice.status === "paid" ? "success" : "default"}>
            {invoice.status.replace(/_/g, " ")}
          </Badge>
        </div>

        <div className="mt-4 grid gap-4 text-sm sm:grid-cols-3">
          <div>
            <p className="text-xs uppercase text-neutral-gray">Student</p>
            <p className="font-medium text-charcoal">{invoice.studentId}</p>
          </div>
          <div>
            <p className="text-xs uppercase text-neutral-gray">Responsible Payer</p>
            <p className="font-medium text-charcoal">{invoice.responsiblePayerUid}</p>
          </div>
          <div>
            <p className="text-xs uppercase text-neutral-gray">Billing Period</p>
            <p className="font-medium text-charcoal">{invoice.billingPeriod}</p>
          </div>
        </div>

        <div className="mt-6 border-t border-border-gray pt-4">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border-gray text-xs uppercase text-neutral-gray">
                <th className="py-2">Description</th>
                <th className="py-2">Qty</th>
                <th className="py-2 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-gray/60">
              {invoice.lineItems.map((li) => (
                <tr key={li.id}>
                  <td className="py-2.5 text-charcoal">{li.description}</td>
                  <td className="py-2.5 text-neutral-gray">{li.quantity}</td>
                  <td className="py-2.5 text-right font-medium text-charcoal">
                    {formatCents(li.lineTotalCents, invoice.currency)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="mt-4 space-y-1 border-t border-border-gray pt-3 text-sm text-right">
            <p>Subtotal: {formatCents(invoice.subtotalCents, invoice.currency)}</p>
            {invoice.discountTotalCents > 0 && (
              <p className="text-emerald-700">
                Discounts: -{formatCents(invoice.discountTotalCents, invoice.currency)}
              </p>
            )}
            {invoice.taxTotalCents > 0 && (
              <p>Tax: {formatCents(invoice.taxTotalCents, invoice.currency)}</p>
            )}
            <p className="font-serif text-lg text-charcoal">
              Total: {formatCents(invoice.totalCents, invoice.currency)}
            </p>
            <p className="text-xs text-neutral-gray">
              Paid: {formatCents(invoice.amountPaidCents, invoice.currency)} · Outstanding:{" "}
              <strong>{formatCents(invoice.outstandingBalanceCents, invoice.currency)}</strong>
            </p>
          </div>
        </div>
      </Card>

      {payments.length > 0 && (
        <Card>
          <h3 className="mb-3 font-serif text-base text-charcoal">
            Applied Confirmed Payments ({payments.length})
          </h3>
          <div className="space-y-2 text-sm">
            {payments.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between rounded border border-border-gray p-3"
              >
                <Link
                  href={`/admin/finance/payments/${p.id}`}
                  className="font-medium text-charcoal hover:text-gold-700 hover:underline"
                >
                  {p.transactionNumber} ({p.paymentMethod.toUpperCase()})
                </Link>
                <span>{formatCents(p.amountCents, p.currency)}</span>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
