"use client";

import * as React from "react";
import {
  Alert,
  Badge,
  Button,
  Card,
  FormField,
  Input,
} from "@/components/ui";

export function PublicApplicationStatusClient() {
  const [trackingCode, setTrackingCode] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [result, setResult] = React.useState<{
    trackingCode: string;
    programId: string;
    preferredModality: string;
    status: string;
    submittedAt: string;
  } | null>(null);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const res = await fetch("/api/public/admissions/status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ trackingCode: trackingCode.trim(), email: email.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Application not found");
      setResult(data.application);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lookup failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card>
      <form onSubmit={handleLookup} className="space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          <FormField label="Tracking Code / Código" required>
            <Input
              value={trackingCode}
              onChange={(e) => setTrackingCode(e.target.value)}
              placeholder="RMA-APP-2026-XXXXXX"
              required
            />
          </FormField>
          <FormField label="Applicant Email / Correo" required>
            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </FormField>
        </div>
        <Button type="submit" disabled={loading}>
          {loading ? "Checking..." : "Check Application Status / Consultar Estado"}
        </Button>
      </form>

      {error && (
        <div className="mt-4">
          <Alert variant="error" title="Not Found">
            {error}
          </Alert>
        </div>
      )}

      {result && (
        <div className="mt-6 rounded border border-border-gray bg-warm-ivory/60 p-5 space-y-2">
          <div className="flex items-center justify-between">
            <p className="font-serif text-lg text-charcoal">{result.trackingCode}</p>
            <Badge variant={result.status === "accepted" ? "success" : "gold"}>
              {result.status.replace(/_/g, " ")}
            </Badge>
          </div>
          <p className="text-sm text-neutral-gray">
            Program: <strong className="text-charcoal">{result.programId}</strong> · Modality:{" "}
            {result.preferredModality.replace(/_/g, " ")} · Submitted:{" "}
            {result.submittedAt.slice(0, 10)}
          </p>
        </div>
      )}
    </Card>
  );
}
