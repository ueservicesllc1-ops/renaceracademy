"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { BILLING_FREQUENCIES } from "@/lib/db/finance-models";
import { MODALITIES } from "@/lib/db/models";
import {
  Button,
  Card,
  FormField,
  Input,
  Select,
  Textarea,
  useNotifications,
} from "@/components/ui";

export function TuitionPlanCreateForm() {
  const router = useRouter();
  const { notify } = useNotifications();
  const [submitting, setSubmitting] = React.useState(false);

  const [code, setCode] = React.useState("");
  const [name, setName] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [programId, setProgramId] = React.useState("piano");
  const [modality, setModality] = React.useState("in_person");
  const [billingFrequency, setBillingFrequency] = React.useState("monthly");
  const [enrollmentDollars, setEnrollmentDollars] = React.useState("50");
  const [monthlyDollars, setMonthlyDollars] = React.useState("125");
  const [effectiveDate, setEffectiveDate] = React.useState(
    new Date().toISOString().slice(0, 10)
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/finance/tuition-plans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: code.toUpperCase().trim(),
          name,
          description,
          programId,
          modality,
          billingFrequency,
          currency: "USD",
          enrollmentFeeCents: Math.round(Number(enrollmentDollars) * 100),
          monthlyTuitionCents: Math.round(Number(monthlyDollars) * 100),
          effectiveDate,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to create plan");
      notify({
        title: "Tuition plan created",
        message: `"${data.item.name}" saved.`,
        tone: "success",
      });
      router.push("/admin/finance/tuition-plans");
    } catch (err) {
      notify({
        title: "Error",
        message: err instanceof Error ? err.message : "Could not save plan",
        tone: "error",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          <FormField label="Plan Code" required>
            <Input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="e.g., PIA-INP-2026"
              required
            />
          </FormField>
          <FormField label="Plan Name" required>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Individual Piano — In-Person"
              required
            />
          </FormField>
          <FormField label="Program ID" required>
            <Input value={programId} onChange={(e) => setProgramId(e.target.value)} required />
          </FormField>
          <FormField label="Modality" required>
            <Select
              value={modality}
              onChange={(e) => setModality(e.target.value)}
              options={MODALITIES.map((m) => ({ value: m, label: m.replace(/_/g, " ") }))}
            />
          </FormField>
          <FormField label="Enrollment Fee (USD)" required>
            <Input
              type="number"
              step="0.01"
              min="0"
              value={enrollmentDollars}
              onChange={(e) => setEnrollmentDollars(e.target.value)}
              required
            />
          </FormField>
          <FormField label="Monthly Tuition (USD)" required>
            <Input
              type="number"
              step="0.01"
              min="0"
              value={monthlyDollars}
              onChange={(e) => setMonthlyDollars(e.target.value)}
              required
            />
          </FormField>
          <FormField label="Billing Frequency" required>
            <Select
              value={billingFrequency}
              onChange={(e) => setBillingFrequency(e.target.value)}
              options={BILLING_FREQUENCIES.map((f) => ({
                value: f,
                label: f.replace(/_/g, " "),
              }))}
            />
          </FormField>
          <FormField label="Effective Date" required>
            <Input
              type="date"
              value={effectiveDate}
              onChange={(e) => setEffectiveDate(e.target.value)}
              required
            />
          </FormField>
        </div>
        <FormField label="Description">
          <Textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
        </FormField>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => router.push("/admin/finance/tuition-plans")}>
            Cancel
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? "Saving..." : "Create Tuition Plan"}
          </Button>
        </div>
      </form>
    </Card>
  );
}
