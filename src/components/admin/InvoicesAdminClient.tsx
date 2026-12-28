"use client";

import * as React from "react";
import Link from "next/link";
import {
  CHARGE_CATEGORIES,
  type InvoiceDocument,
} from "@/lib/db/finance-models";
import { formatCents } from "@/lib/finance/billing-engine";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  FormField,
  Input,
  LoadingState,
  Select,
  Table,
  useNotifications,
  type TableColumn,
} from "@/components/ui";

export function InvoicesAdminClient({ canWrite }: { canWrite: boolean }) {
  const { notify } = useNotifications();
  const [items, setItems] = React.useState<InvoiceDocument[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [showCreate, setShowCreate] = React.useState(false);

  const [studentId, setStudentId] = React.useState("");
  const [billingPeriod, setBillingPeriod] = React.useState(
    new Date().toISOString().slice(0, 7)
  );
  const [description, setDescription] = React.useState("Monthly Tuition");
  const [category, setCategory] = React.useState("monthly_tuition");
  const [amountDollars, setAmountDollars] = React.useState("125");
  const [dueDate, setDueDate] = React.useState(
    new Date(Date.now() + 10 * 86400000).toISOString().slice(0, 10)
  );

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/finance/invoices");
      if (!res.ok) throw new Error("Failed to load invoices");
      const data = await res.json();
      setItems(data.items ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load invoices");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/admin/finance/invoices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId: studentId.trim(),
          billingPeriod,
          dueDate,
          status: "issued",
          lineItems: [
            {
              description,
              category,
              quantity: 1,
              unitAmountCents: Math.round(Number(amountDollars) * 100),
            },
          ],
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to create invoice");
      notify({
        title: "Invoice issued",
        message: `Invoice ${data.item.invoiceNumber} created.`,
        tone: "success",
      });
      setShowCreate(false);
      setStudentId("");
      await load();
    } catch (err) {
      notify({
        title: "Error",
        message: err instanceof Error ? err.message : "Could not issue invoice",
        tone: "error",
      });
    }
  };

  const columns: TableColumn<InvoiceDocument>[] = [
    {
      key: "number",
      header: "Invoice",
      render: (inv) => (
        <Link
          href={`/admin/finance/invoices/${inv.id}`}
          className="font-medium text-charcoal hover:text-gold-700 hover:underline"
        >
          {inv.invoiceNumber}
        </Link>
      ),
    },
    { key: "student", header: "Student", render: (inv) => <span className="text-sm">{inv.studentId}</span> },
    { key: "period", header: "Period", render: (inv) => <span className="text-xs text-neutral-gray">{inv.billingPeriod}</span> },
    { key: "total", header: "Total", render: (inv) => <span>{formatCents(inv.totalCents, inv.currency)}</span> },
    {
      key: "balance",
      header: "Outstanding",
      render: (inv) => (
        <span className="font-medium text-charcoal">
          {formatCents(inv.outstandingBalanceCents, inv.currency)}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (inv) => (
        <Badge
          variant={
            inv.status === "paid"
              ? "success"
              : inv.status === "overdue"
                ? "error"
                : "default"
          }
        >
          {inv.status.replace(/_/g, " ")}
        </Badge>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {canWrite && (
        <div className="flex justify-end">
          <Button onClick={() => setShowCreate((v) => !v)}>
            {showCreate ? "Close Form" : "Issue New Invoice"}
          </Button>
        </div>
      )}

      {showCreate && canWrite && (
        <Card>
          <h3 className="mb-3 font-serif text-lg text-charcoal">Issue Institutional Invoice</h3>
          <form onSubmit={handleCreate} className="grid gap-4 md:grid-cols-3">
            <FormField label="Student UID" required>
              <Input value={studentId} onChange={(e) => setStudentId(e.target.value)} required />
            </FormField>
            <FormField label="Billing Period" required>
              <Input value={billingPeriod} onChange={(e) => setBillingPeriod(e.target.value)} required />
            </FormField>
            <FormField label="Due Date" required>
              <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} required />
            </FormField>
            <FormField label="Line Item Description" required>
              <Input value={description} onChange={(e) => setDescription(e.target.value)} required />
            </FormField>
            <FormField label="Charge Category" required>
              <Select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                options={CHARGE_CATEGORIES.map((c) => ({
                  value: c,
                  label: c.replace(/_/g, " "),
                }))}
              />
            </FormField>
            <FormField label="Amount (USD)" required>
              <Input
                type="number"
                step="0.01"
                min="1"
                value={amountDollars}
                onChange={(e) => setAmountDollars(e.target.value)}
                required
              />
            </FormField>
            <div className="md:col-span-3 flex justify-end">
              <Button type="submit">Issue Invoice</Button>
            </div>
          </form>
        </Card>
      )}

      {loading ? (
        <LoadingState label="Loading invoices..." />
      ) : error ? (
        <ErrorState title="Could not load invoices" description={error} onRetry={load} />
      ) : items.length === 0 ? (
        <EmptyState
          title="No invoices issued"
          description="Issued enrollment and monthly tuition invoices will appear here."
        />
      ) : (
        <Card padding="none">
          <Table columns={columns} data={items} keyExtractor={(i) => i.id} />
        </Card>
      )}
    </div>
  );
}
