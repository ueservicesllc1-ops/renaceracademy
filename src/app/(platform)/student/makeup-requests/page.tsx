"use client";

import React, { useCallback, useEffect, useState } from "react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Alert } from "@/components/ui/Alert";
import { EmptyState } from "@/components/ui/EmptyState";
import type { MakeupRequestDocument } from "@/lib/db/academic-operations-models";

export default function StudentMakeupRequestsPage() {
  const [items, setItems] = useState<MakeupRequestDocument[]>([]);
  const [originalSessionId, setOriginalSessionId] = useState("");
  const [reason, setReason] = useState("");
  const [preferredDatesNotes, setPreferredDatesNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/student/makeup-requests");
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Failed to load makeup requests");
      setItems(json.items ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load");
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/student/makeup-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          originalSessionId,
          reason,
          preferredDatesNotes,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Makeup request could not be submitted");
      setOriginalSessionId("");
      setReason("");
      setPreferredDatesNotes("");
      setNotice("Makeup class request submitted for academic coordinator review.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Submit failed");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Makeup Class Requests"
        description="Submit makeup requests for eligible excused absences or academy-cancelled sessions according to institutional policy."
      />

      {error && (
        <Alert variant="error" title="Request Not Eligible">
          {error}
        </Alert>
      )}
      {notice && (
        <Alert variant="success" title="Submitted">
          {notice}
        </Alert>
      )}

      <Card className="p-5">
        <form onSubmit={handleSubmit} className="grid gap-3 md:grid-cols-3 items-end">
          <Input
            required
            placeholder="Original Session ID"
            value={originalSessionId}
            onChange={(e) => setOriginalSessionId(e.target.value)}
          />
          <Input
            required
            placeholder="Reason (e.g., Excused medical absence)"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
          <Input
            placeholder="Preferred makeup days/times (optional)"
            value={preferredDatesNotes}
            onChange={(e) => setPreferredDatesNotes(e.target.value)}
          />
          <div className="md:col-span-3 flex justify-end">
            <Button type="submit" variant="gold" size="sm" disabled={submitting}>
              {submitting ? "Submitting..." : "Submit Makeup Request"}
            </Button>
          </div>
        </form>
      </Card>

      {items.length === 0 ? (
        <EmptyState
          title="No makeup requests submitted"
          description="Your makeup class requests and coordinator decisions will appear here."
        />
      ) : (
        <Card className="divide-y divide-[#E7E5E0] p-0">
          {items.map((req) => (
            <div key={req.id} className="flex flex-wrap items-center justify-between gap-2 p-4 text-sm">
              <div>
                <p className="font-medium text-[#171717]">
                  Session {req.originalSessionDate} ({req.originalSessionId})
                </p>
                <p className="text-xs text-[#777777]">Reason: {req.reason}</p>
                {req.reviewNotes && (
                  <p className="text-xs text-[#555555]">Coordinator note: {req.reviewNotes}</p>
                )}
              </div>
              <Badge
                variant={
                  req.status === "approved" || req.status === "scheduled" || req.status === "completed"
                    ? "success"
                    : req.status === "rejected"
                      ? "error"
                      : "warning"
                }
              >
                {req.status}
              </Badge>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}
