"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Select } from "@/components/ui/Select";
import { Badge } from "@/components/ui/Badge";
import { Alert } from "@/components/ui/Alert";
import { EmptyState } from "@/components/ui/EmptyState";
import type { ParentOverviewChildCard } from "@/lib/portals/portal-unification";

interface ChildAcademicsPayload {
  results?: Array<{
    id: string;
    assessmentId: string;
    programId: string;
    percentageScore: number;
    performanceLabel: string;
    passed: boolean;
    publicFeedback: string;
    publishedAt: string;
  }>;
  competencies?: Array<{
    id: string;
    competencyId: string;
    state: string;
    evaluatedAt: string;
  }>;
}

export default function ParentAcademicProgressHubPage() {
  const [children, setChildren] = useState<ParentOverviewChildCard[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [academics, setAcademics] = useState<ChildAcademicsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/parent/overview")
      .then((r) => r.json())
      .then((json) => {
        const list: ParentOverviewChildCard[] = json.children ?? [];
        setChildren(list);
        if (list.length > 0) setSelectedId(list[0].studentId);
      })
      .catch(() => setError("Failed to load linked children"))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    setAcademics(null);
    fetch(`/api/parent/children/${selectedId}/academics`)
      .then((r) => r.json())
      .then((json) => {
        if (json.error) throw new Error(json.error);
        setAcademics(json);
      })
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Failed to load academics")
      );
  }, [selectedId]);

  const activeChild = children.find((c) => c.studentId === selectedId);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Academic Progress / Progreso Académico"
        description="Select a verified child to inspect their individual published grades, teacher feedback, and competency milestones."
      />

      {error && (
        <Alert variant="error" title="Error">
          {error}
        </Alert>
      )}

      {loading ? (
        <Card className="p-6 text-sm text-[#777777]">Loading...</Card>
      ) : children.length === 0 ? (
        <EmptyState
          title="No verified linked students"
          description="Academic progress becomes available once your guardian relationship is verified."
        />
      ) : (
        <>
          <Card className="p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-[260px]">
              <Select
                value={selectedId}
                onChange={(e) => setSelectedId(e.target.value)}
                options={children.map((c) => ({
                  value: c.studentId,
                  label: `${c.fullName} (${c.currentAcademicLevel})`,
                }))}
              />
            </div>
            {activeChild && (
              <div className="flex gap-3 text-xs">
                <Link
                  href={`/parent/children/${activeChild.studentId}/progress`}
                  className="font-medium text-[#C5A46D] hover:underline"
                >
                  Full Progress View &rarr;
                </Link>
                <Link
                  href={`/parent/children/${activeChild.studentId}/grades`}
                  className="font-medium text-[#C5A46D] hover:underline"
                >
                  Full Gradebook &rarr;
                </Link>
              </div>
            )}
          </Card>

          {academics && (
            <div className="grid gap-4 md:grid-cols-2">
              <Card className="p-5 space-y-3">
                <h2 className="text-sm font-semibold uppercase tracking-wider text-[#171717]">
                  Published Assessment Results
                </h2>
                {!academics.results || academics.results.length === 0 ? (
                  <p className="text-sm text-[#777777]">
                    No published results for this student yet.
                  </p>
                ) : (
                  <div className="divide-y divide-[#E7E5E0] text-sm">
                    {academics.results.map((r) => (
                      <div key={r.id} className="py-2.5 space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="font-medium text-[#171717]">
                            {r.programId} &bull; {r.assessmentId}
                          </span>
                          <Badge variant={r.passed ? "success" : "warning"}>
                            {r.percentageScore}% ({r.performanceLabel})
                          </Badge>
                        </div>
                        {r.publicFeedback && (
                          <p className="text-xs text-[#555555]">{r.publicFeedback}</p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              <Card className="p-5 space-y-3">
                <h2 className="text-sm font-semibold uppercase tracking-wider text-[#171717]">
                  Competency Milestones
                </h2>
                {!academics.competencies || academics.competencies.length === 0 ? (
                  <p className="text-sm text-[#777777]">
                    No competency evaluations recorded yet.
                  </p>
                ) : (
                  <div className="divide-y divide-[#E7E5E0] text-sm">
                    {academics.competencies.map((c) => (
                      <div key={c.id} className="flex items-center justify-between py-2">
                        <span>{c.competencyId}</span>
                        <Badge variant="default">{c.state}</Badge>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </div>
          )}
        </>
      )}
    </div>
  );
}
