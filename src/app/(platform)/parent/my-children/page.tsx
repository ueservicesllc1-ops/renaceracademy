"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";
import { EmptyState } from "@/components/ui/EmptyState";
import type { ParentOverviewResponse } from "@/lib/portals/portal-unification";

export default function ParentMyChildrenPage() {
  const [data, setData] = useState<ParentOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/parent/overview")
      .then((r) => r.json())
      .then((json) => {
        if (json.error) throw new Error(json.error);
        setData(json);
      })
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Failed to load children")
      )
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Children / Mis Hijos"
        description="Verified linked students associated with your parent/guardian account."
      />

      {error && (
        <Alert variant="error" title="Error">
          {error}
        </Alert>
      )}

      {loading ? (
        <Card className="p-6 text-sm text-[#777777]">Loading linked students...</Card>
      ) : !data || data.children.length === 0 ? (
        <EmptyState
          title="No verified linked students"
          description="Contact Renacer Music Academy administration to verify your parent/guardian relationship."
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {data.children.map((child) => (
            <Card key={child.studentId} className="p-5 space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-mono text-[#777777]">
                    {child.studentCode} &bull; {child.relationshipType}
                  </p>
                  <h2 className="font-serif text-xl text-[#171717]">
                    {child.fullName}
                  </h2>
                  <p className="text-xs text-[#777777] capitalize">
                    Programs: {child.programIds.join(", ").replace(/_/g, " ") || "—"} &bull; Level:{" "}
                    {child.currentAcademicLevel}
                  </p>
                </div>
                <Badge variant={child.enrollmentStatus === "active" ? "success" : "warning"}>
                  {child.enrollmentStatus}
                </Badge>
              </div>

              <div className="flex flex-wrap gap-2">
                <Link href={`/parent/children/${child.studentId}/progress`}>
                  <Button size="sm" variant="gold">
                    Academic Progress
                  </Button>
                </Link>
                <Link href={`/parent/children/${child.studentId}/grades`}>
                  <Button size="sm" variant="secondary">
                    Grades
                  </Button>
                </Link>
                <Link href={`/parent/children/${child.studentId}/onboarding`}>
                  <Button size="sm" variant="secondary">
                    Onboarding
                  </Button>
                </Link>
                {child.isResponsiblePayer && (
                  <Link href={`/parent/children/${child.studentId}/finances`}>
                    <Button size="sm" variant="secondary">
                      Billing &amp; Invoices
                    </Button>
                  </Link>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
