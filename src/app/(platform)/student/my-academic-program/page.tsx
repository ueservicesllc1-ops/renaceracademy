"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";
import { EmptyState } from "@/components/ui/EmptyState";
import type { OfficialAcademicTranscript } from "@/lib/db/certificates-models";

export default function StudentMyAcademicProgramPage() {
  const [transcript, setTranscript] = useState<OfficialAcademicTranscript | null>(
    null
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/student/transcript")
      .then((r) => r.json())
      .then((json) => {
        if (json.error) throw new Error(json.error);
        setTranscript(json.transcript ?? null);
      })
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Failed to load academic program")
      )
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Academic Program / Mi Programa Académico"
        description="Your enrolled music program(s), current academic level, competency progress, and level progression history."
        actions={
          <div className="flex gap-2">
            <Link href="/student/progress">
              <Button size="sm" variant="secondary">
                Detailed Progress
              </Button>
            </Link>
            <Link href="/student/transcript">
              <Button size="sm" variant="gold">
                Official Transcript
              </Button>
            </Link>
          </div>
        }
      />

      {error && (
        <Alert variant="error" title="Error">
          {error}
        </Alert>
      )}

      {loading ? (
        <Card className="p-6 text-sm text-[#777777]">Loading your academic program...</Card>
      ) : !transcript || transcript.enrollments.length === 0 ? (
        <EmptyState
          title="No active program enrollment yet"
          description="Your enrolled music program, level roadmap, and curriculum milestones will appear here once enrollment is confirmed."
        />
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-2">
            {transcript.enrollments.map((enr) => (
              <Card key={enr.enrollmentId} className="p-5 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="font-serif text-xl text-[#171717]">
                      {enr.programName.en}
                    </h2>
                    <p className="text-xs text-[#777777]">{enr.programName.es}</p>
                  </div>
                  <Badge variant={enr.enrollmentStatus === "active" ? "success" : "warning"}>
                    {enr.enrollmentStatus}
                  </Badge>
                </div>
                <p className="text-sm text-[#171717]">
                  Level: <strong>{enr.academicLevelName.en}</strong> ({enr.academicLevelName.es})
                </p>
                <p className="text-xs text-[#777777]">
                  Academic Period: {enr.academicPeriodId} &bull; Modality: {enr.modality} &bull; Enrolled: {enr.enrollmentDate}
                </p>
              </Card>
            ))}
          </div>

          <Card className="p-5 space-y-3">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-[#171717]">
              Academic Level Progression History
            </h2>
            {transcript.progressionHistory.length === 0 ? (
              <p className="text-sm text-[#777777]">
                No level progression reviews recorded yet. Advancement is based on academic competencies and authorized faculty evaluations.
              </p>
            ) : (
              <div className="divide-y divide-[#E7E5E0] text-sm">
                {transcript.progressionHistory.map((p) => (
                  <div key={p.id} className="flex items-center justify-between py-2">
                    <span>
                      {p.programId}: {p.currentLevelId} &rarr; {p.targetLevelId}
                    </span>
                    <Badge variant={p.status === "approved" ? "success" : "warning"}>
                      {p.status}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
