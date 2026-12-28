"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";
import { EmptyState } from "@/components/ui/EmptyState";
import type { TeacherAssignmentLifecycleState } from "@/lib/portals/portal-unification";

interface TeacherAssignmentSummary {
  id: string;
  title: string;
  assessmentType: string;
  programId: string;
  academicLevelId: string;
  classGroupId: string | null;
  status: string;
  assessmentDate: string;
  submissionDeadline: string | null;
  totalStudents: number;
  stateCounts: Record<TeacherAssignmentLifecycleState, number>;
}

export default function TeacherAssignmentsDashboardPage() {
  const [items, setItems] = useState<TeacherAssignmentSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/teacher/assignments")
      .then((r) => r.json())
      .then((json) => {
        if (json.error) throw new Error(json.error);
        setItems(json.items ?? []);
      })
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Failed to load assignments")
      )
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Assignments & Practical Evaluations / Tareas"
        description="Track all five submission and grading states across your assigned classes and launch the B2 playback & rubric grading workspace."
        actions={
          <Link href="/teacher/assessments">
            <Button size="sm" variant="secondary">
              All Assessments
            </Button>
          </Link>
        }
      />

      {error && (
        <Alert variant="error" title="Error">
          {error}
        </Alert>
      )}

      {loading ? (
        <Card className="p-6 text-sm text-[#777777]">Loading assignments...</Card>
      ) : items.length === 0 ? (
        <EmptyState
          title="No active assignments or practical evaluations"
          description="Published homework, audio/video practicals, and exams assigned to your classes will appear here."
        />
      ) : (
        <div className="space-y-4">
          {items.map((a) => (
            <Card key={a.id} className="p-5 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="font-serif text-lg text-[#171717]">{a.title}</h2>
                  <p className="text-xs text-[#777777] capitalize">
                    {a.assessmentType.replace(/_/g, " ")} &bull; {a.programId.replace(/_/g, " ")} ({a.academicLevelId}) &bull; Due:{" "}
                    {a.submissionDeadline ?? a.assessmentDate}
                  </p>
                </div>
                <Link href={`/teacher/assessments/${a.id}`}>
                  <Button size="sm" variant="gold">
                    Review &amp; Grade &rarr;
                  </Button>
                </Link>
              </div>

              <div className="grid grid-cols-2 gap-2 border-t border-[#E7E5E0] pt-3 text-xs sm:grid-cols-5">
                <div className="rounded-sm bg-[#F7F5F0] p-2">
                  <p className="text-[#777777]">Not Submitted</p>
                  <p className="text-base font-semibold text-[#171717]">
                    {a.stateCounts.not_submitted}
                  </p>
                </div>
                <div className="rounded-sm bg-warning-bg p-2">
                  <p className="text-warning">Awaiting Review</p>
                  <p className="text-base font-semibold text-[#171717]">
                    {a.stateCounts.awaiting_review}
                  </p>
                </div>
                <div className="rounded-sm bg-info-bg p-2">
                  <p className="text-info">Reviewed (Draft)</p>
                  <p className="text-base font-semibold text-[#171717]">
                    {a.stateCounts.reviewed}
                  </p>
                </div>
                <div className="rounded-sm bg-error-bg p-2">
                  <p className="text-error">Returned</p>
                  <p className="text-base font-semibold text-[#171717]">
                    {a.stateCounts.returned_for_revision}
                  </p>
                </div>
                <div className="rounded-sm bg-success-bg p-2">
                  <p className="text-success">Graded &amp; Published</p>
                  <p className="text-base font-semibold text-[#171717]">
                    {a.stateCounts.graded_published}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between text-[11px] text-[#777777]">
                <span>Total Roster Scope: {a.totalStudents} students</span>
                <Badge variant="default">{a.status}</Badge>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
