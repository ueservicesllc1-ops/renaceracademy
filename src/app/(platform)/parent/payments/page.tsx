"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";
import { EmptyState } from "@/components/ui/EmptyState";
import type { ParentOverviewChildCard } from "@/lib/portals/portal-unification";

export default function ParentPaymentsHubPage() {
  const [children, setChildren] = useState<ParentOverviewChildCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/parent/overview")
      .then((r) => r.json())
      .then((json) => {
        if (json.error) throw new Error(json.error);
        setChildren(json.children ?? []);
      })
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Failed to load billing overview")
      )
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Family Payments & Billing / Pagos Familiares"
        description="Individual billing accounts and invoices for each verified child where you are an authorized responsible payer."
      />

      {error && (
        <Alert variant="error" title="Error">
          {error}
        </Alert>
      )}

      {loading ? (
        <Card className="p-6 text-sm text-[#777777]">Loading billing accounts...</Card>
      ) : children.length === 0 ? (
        <EmptyState
          title="No verified linked students"
          description="Billing accounts appear once your guardian and responsible-payer relationship is verified."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {children.map((child) => (
            <Card key={child.studentId} className="p-5 space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-mono text-[#777777]">{child.studentCode}</p>
                  <h2 className="font-serif text-lg text-[#171717]">{child.fullName}</h2>
                </div>
                <Badge variant={child.isResponsiblePayer ? "gold" : "default"}>
                  {child.isResponsiblePayer ? "Authorized Payer" : "View Restricted"}
                </Badge>
              </div>

              {child.financialSummary ? (
                <>
                  <div className="text-sm space-y-1">
                    <p>
                      Outstanding Balance:{" "}
                      <strong>
                        ${(child.financialSummary.outstandingBalanceCents / 100).toFixed(2)}{" "}
                        {child.financialSummary.currency}
                      </strong>
                    </p>
                    <p className="text-xs text-[#777777]">
                      Overdue Invoices: {child.financialSummary.overdueInvoicesCount}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Link href={`/parent/children/${child.studentId}/finances`}>
                      <Button size="sm" variant="gold">
                        Billing &amp; Payments
                      </Button>
                    </Link>
                    <Link href={`/parent/children/${child.studentId}/invoices`}>
                      <Button size="sm" variant="secondary">
                        View Invoices
                      </Button>
                    </Link>
                  </div>
                </>
              ) : (
                <p className="text-xs text-[#777777]">
                  Financial records for this student are restricted to the designated responsible payer.
                </p>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
