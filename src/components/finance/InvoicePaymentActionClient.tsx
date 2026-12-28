"use client";

import * as React from "react";
import type { FinancialSettingsDocument, InvoiceDocument } from "@/lib/db/finance-models";
import { formatCents } from "@/lib/finance/billing-engine";
import {
  Alert,
  Button,
  Card,
  FormField,
  Input,
  useNotifications,
} from "@/components/ui";

export function InvoicePaymentActionClient({
  invoices,
  zelleInstructions,
}: {
  invoices: InvoiceDocument[];
  zelleInstructions: FinancialSettingsDocument["zelleInstructions"];
}) {
  const { notify } = useNotifications();
  const payable = invoices.filter(
    (i) => i.outstandingBalanceCents > 0 && i.status !== "void" && i.status !== "draft"
  );
  const [selectedInvoiceId, setSelectedInvoiceId] = React.useState(
    payable[0]?.id ?? ""
  );
  const [zelleRef, setZelleRef] = React.useState("");
  const [senderName, setSenderName] = React.useState("");
  const [paymentDate, setPaymentDate] = React.useState(
    new Date().toISOString().slice(0, 10)
  );
  const [proofFile, setProofFile] = React.useState<File | null>(null);
  const [busy, setBusy] = React.useState(false);

  const selectedInvoice = payable.find((i) => i.id === selectedInvoiceId) ?? null;

  const startOnlineCheckout = async (provider: "stripe" | "paypal") => {
    if (!selectedInvoice) return;
    setBusy(true);
    try {
      const res = await fetch("/api/payments/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ invoiceId: selectedInvoice.id, provider }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? `${provider} checkout unavailable`);
      const url = data.checkoutUrl ?? data.approveUrl;
      if (url) window.location.href = url;
    } catch (e) {
      notify({
        title: `${provider.toUpperCase()} unavailable`,
        message: e instanceof Error ? e.message : "Provider not configured",
        tone: "error",
      });
    } finally {
      setBusy(false);
    }
  };

  const submitZelle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedInvoice) return;
    setBusy(true);
    try {
      const res = await fetch("/api/payments/zelle", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          invoiceId: selectedInvoice.id,
          reportedAmountCents: selectedInvoice.outstandingBalanceCents,
          zelleReference: zelleRef.trim(),
          senderName: senderName.trim(),
          paymentDate,
          proofFileName: proofFile?.name ?? null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Zelle submission failed");

      const submissionId: string | undefined = data.submission?.id;
      if (proofFile && submissionId) {
        const fd = new FormData();
        fd.append("submissionId", submissionId);
        fd.append("file", proofFile);
        const uploadRes = await fetch("/api/media/finance/zelle-proof", {
          method: "POST",
          body: fd,
        });
        const uploadJson = await uploadRes.json();
        if (!uploadRes.ok) {
          throw new Error(
            uploadJson.error ??
              "Zelle reference saved, but receipt upload failed. Please retry."
          );
        }
      }

      notify({
        title: "Zelle submission received (Pending Verification)",
        message: proofFile
          ? "Your payment reference and receipt proof were securely uploaded for administrative verification."
          : "Your payment reference has been submitted for administrative verification. Invoices are updated only after bank confirmation.",
        tone: "success",
      });
      setZelleRef("");
      setProofFile(null);
    } catch (e) {
      notify({
        title: "Submission failed",
        message: e instanceof Error ? e.message : "Could not submit Zelle proof",
        tone: "error",
      });
    } finally {
      setBusy(false);
    }
  };

  if (payable.length === 0) return null;

  return (
    <Card>
      <h3 className="mb-3 font-serif text-lg text-charcoal">Pay an Open Invoice</h3>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <select
          value={selectedInvoiceId}
          onChange={(e) => setSelectedInvoiceId(e.target.value)}
          className="h-10 rounded border border-border-gray bg-white px-3 text-sm text-charcoal"
        >
          {payable.map((inv) => (
            <option key={inv.id} value={inv.id}>
              {inv.invoiceNumber} — {formatCents(inv.outstandingBalanceCents, inv.currency)} (Due {inv.dueDate})
            </option>
          ))}
        </select>

        <Button
          size="sm"
          disabled={busy || !selectedInvoice}
          onClick={() => startOnlineCheckout("stripe")}
        >
          Pay with Stripe
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={busy || !selectedInvoice}
          onClick={() => startOnlineCheckout("paypal")}
        >
          Pay with PayPal
        </Button>
      </div>

      <div className="border-t border-border-gray pt-4">
        <h4 className="mb-2 font-serif text-base text-charcoal">
          Or Submit Manual Zelle Payment for Verification
        </h4>
        {zelleInstructions.recipientContact ? (
          <Alert variant="info" title="Institutional Zelle Details">
            Recipient: <strong>{zelleInstructions.recipientName}</strong> (
            {zelleInstructions.recipientContact}). {zelleInstructions.memoGuidance}
          </Alert>
        ) : (
          <Alert variant="warning" title="Zelle Recipient Not Yet Configured">
            Institutional Zelle account details will appear here once configured by administration.
          </Alert>
        )}

        <form onSubmit={submitZelle} className="mt-4 grid gap-3 md:grid-cols-2">
          <FormField label="Zelle Confirmation / Reference" required>
            <Input
              value={zelleRef}
              onChange={(e) => setZelleRef(e.target.value)}
              placeholder="e.g., ZEL-982341"
              required
            />
          </FormField>
          <FormField label="Sender Full Name" required>
            <Input
              value={senderName}
              onChange={(e) => setSenderName(e.target.value)}
              required
            />
          </FormField>
          <FormField label="Transfer Date" required>
            <Input
              type="date"
              value={paymentDate}
              onChange={(e) => setPaymentDate(e.target.value)}
              required
            />
          </FormField>
          <FormField label="Receipt Proof File (optional — PDF/JPG/PNG/WebP, max 10 MB)">
            <input
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,.webp"
              onChange={(e) => setProofFile(e.target.files?.[0] ?? null)}
              className="block w-full rounded border border-border-gray bg-white px-3 py-2 text-xs text-charcoal"
            />
          </FormField>
          <div className="md:col-span-2 flex justify-end">
            <Button type="submit" size="sm" disabled={busy}>
              Submit Zelle for Verification
            </Button>
          </div>
        </form>
      </div>
    </Card>
  );
}
