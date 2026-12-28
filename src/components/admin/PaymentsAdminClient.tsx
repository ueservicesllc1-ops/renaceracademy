"use client";

import * as React from "react";
import Link from "next/link";
import type {
  PaymentDocument,
  PaymentSubmissionDocument,
  RefundDocument,
} from "@/lib/db/finance-models";
import { formatCents } from "@/lib/finance/billing-engine";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  Table,
  useNotifications,
  type TableColumn,
} from "@/components/ui";

export function PaymentsAdminClient({
  canVerify,
  canRefund,
}: {
  canVerify: boolean;
  canRefund: boolean;
}) {
  const { notify } = useNotifications();
  const [payments, setPayments] = React.useState<PaymentDocument[]>([]);
  const [zelle, setZelle] = React.useState<PaymentSubmissionDocument[]>([]);
  const [refunds, setRefunds] = React.useState<RefundDocument[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/finance/payments");
      if (!res.ok) throw new Error("Failed to load payments ledger");
      const data = await res.json();
      setPayments(data.payments ?? []);
      setZelle(data.zelleSubmissions ?? []);
      setRefunds(data.refunds ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load payments");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  const decideZelle = async (submissionId: string, decision: "approved" | "rejected") => {
    try {
      const res = await fetch("/api/admin/finance/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          submissionId,
          decision,
          verificationNotes:
            decision === "approved"
              ? "Verified externally against institutional bank records."
              : "Could not verify matching Zelle transfer in bank records.",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Verification failed");
      notify({
        title: `Zelle submission ${decision}`,
        message:
          decision === "approved"
            ? "Confirmed payment recorded and invoice balance updated."
            : "Submission marked rejected and payer notified.",
        tone: "success",
      });
      await load();
    } catch (e) {
      notify({
        title: "Error",
        message: e instanceof Error ? e.message : "Could not process Zelle decision",
        tone: "error",
      });
    }
  };

  const issueFullRefund = async (payment: PaymentDocument) => {
    const remaining = payment.amountCents - payment.refundedAmountCents;
    if (remaining <= 0) return;
    try {
      const res = await fetch("/api/admin/finance/payments", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paymentId: payment.id,
          amountCents: remaining,
          reason: "Authorized administrative refund recorded in ledger",
          providerConfirmed: false,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Refund failed");
      notify({
        title: "Refund recorded",
        message: "Original transaction preserved; refund record linked and audited.",
        tone: "success",
      });
      await load();
    } catch (e) {
      notify({
        title: "Refund failed",
        message: e instanceof Error ? e.message : "Authorization required",
        tone: "error",
      });
    }
  };

  if (loading) return <LoadingState label="Loading immutable payment ledger..." />;
  if (error) return <ErrorState title="Could not load payments" description={error} onRetry={load} />;

  const paymentCols: TableColumn<PaymentDocument>[] = [
    {
      key: "tx",
      header: "Transaction",
      render: (p) => (
        <Link
          href={`/admin/finance/payments/${p.id}`}
          className="font-medium text-charcoal hover:text-gold-700 hover:underline"
        >
          {p.transactionNumber}
        </Link>
      ),
    },
    { key: "student", header: "Student", render: (p) => <span>{p.studentId}</span> },
    { key: "method", header: "Method", render: (p) => <span className="uppercase text-xs">{p.paymentMethod}</span> },
    { key: "amount", header: "Amount", render: (p) => <span className="font-medium">{formatCents(p.amountCents, p.currency)}</span> },
    {
      key: "status",
      header: "Status",
      render: (p) => (
        <Badge variant={p.status === "confirmed" ? "success" : "default"}>
          {p.status}
        </Badge>
      ),
    },
    {
      key: "refund",
      header: "Actions",
      render: (p) =>
        canRefund && p.status === "confirmed" && p.refundedAmountCents < p.amountCents ? (
          <Button size="sm" variant="outline" onClick={() => issueFullRefund(p)}>
            Record Refund
          </Button>
        ) : (
          <span className="text-xs text-neutral-gray">
            {p.refundedAmountCents > 0
              ? `Refunded ${formatCents(p.refundedAmountCents, p.currency)}`
              : "—"}
          </span>
        ),
    },
  ];

  const pendingZelle = zelle.filter((z) => z.status === "pending");

  return (
    <div className="space-y-6">
      <Card>
        <h3 className="mb-2 font-serif text-lg text-charcoal">
          Pending Zelle Manual Payment Verifications ({pendingZelle.length})
        </h3>
        <p className="mb-4 text-xs text-neutral-gray">
          Uploading a receipt never confirms payment. Verify each transfer against institutional bank records before approving.
        </p>
        {pendingZelle.length === 0 ? (
          <EmptyState
            title="No pending Zelle submissions"
            description="Zelle payment proofs submitted by students or parents will appear here for verification."
          />
        ) : (
          <div className="space-y-3">
            {pendingZelle.map((z) => (
              <div
                key={z.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded border border-border-gray p-4"
              >
                <div>
                  <p className="text-sm font-medium text-charcoal">
                    {formatCents(z.reportedAmountCents, z.currency)} · Ref: {z.zelleReference}
                  </p>
                  <p className="text-xs text-neutral-gray">
                    Sender: {z.senderName} · Student: {z.studentId} · Invoice: {z.invoiceId} · Date: {z.paymentDate}
                  </p>
                </div>
                {canVerify && (
                  <div className="flex flex-wrap gap-2">
                    {z.proofStorageKey && (
                      <a
                        href={`/api/media/finance/zelle-proof/${encodeURIComponent(z.id)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center rounded border border-border-gray bg-white px-3 py-1.5 text-xs font-medium text-charcoal hover:bg-warm-ivory"
                      >
                        View Receipt Proof
                      </a>
                    )}
                    <Button size="sm" onClick={() => decideZelle(z.id, "approved")}>
                      Approve & Record
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => decideZelle(z.id, "rejected")}
                    >
                      Reject
                    </Button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card padding="none">
        <div className="border-b border-border-gray px-5 py-3">
          <h3 className="font-serif text-base text-charcoal">
            Confirmed Payment Ledger ({payments.length}) · Refunds ({refunds.length})
          </h3>
        </div>
        {payments.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No confirmed payments recorded"
              description="Verified Stripe, PayPal, Zelle, and manual payments will appear here."
            />
          </div>
        ) : (
          <Table columns={paymentCols} data={payments} keyExtractor={(p) => p.id} />
        )}
      </Card>
    </div>
  );
}
