"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";
import { EmptyState } from "@/components/ui/EmptyState";
import type {
  ClassGroupDocument,
  ClassSessionDocument,
} from "@/lib/db/operations-models";

interface StudentOperationsPayload {
  classes?: ClassGroupDocument[];
  sessions?: ClassSessionDocument[];
}

export default function StudentMyClassesPage() {
  const [data, setData] = useState<StudentOperationsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/student/operations")
      .then((r) => r.json())
      .then((json) => {
        if (json.error) throw new Error(json.error);
        setData(json);
      })
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Failed to load classes")
      )
      .finally(() => setLoading(false));
  }, []);

  const classes = data?.classes ?? [];
  const recentExecuted = (data?.sessions ?? []).filter(
    (s) => s.contentCovered || s.recommendedPractice
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Classes / Mis Clases"
        description="Your active class groups, assigned teachers, modalities, and recent lesson practice notes."
        actions={
          <div className="flex gap-2">
            <Link href="/student/my-schedule">
              <Button size="sm" variant="secondary">
                Weekly Schedule
              </Button>
            </Link>
            <Link href="/student/practice-log">
              <Button size="sm" variant="gold">
                Practice Log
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
        <Card className="p-6 text-sm text-[#777777]">Loading your classes...</Card>
      ) : classes.length === 0 ? (
        <EmptyState
          title="No active class group assignments yet"
          description="Once administration places you into a class group, your studio/online classes will appear here."
        />
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-2">
            {classes.map((cls) => (
              <Card key={cls.id} className="p-5 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-mono text-[#777777]">{cls.code}</p>
                    <h2 className="font-serif text-lg text-[#171717]">{cls.name}</h2>
                  </div>
                  <Badge variant={cls.status === "active" || cls.status === "open" ? "success" : "default"}>
                    {cls.status}
                  </Badge>
                </div>
                <p className="text-xs text-[#777777] capitalize">
                  Program: {cls.programId.replace(/_/g, " ")} &bull; Level: {cls.academicLevelId} &bull; Modality: {cls.modality}
                </p>
                <p className="text-xs text-[#555555]">
                  Teacher ID: {cls.teacherId} &bull; Period: {cls.academicPeriodId}
                </p>
              </Card>
            ))}
          </div>

          {recentExecuted.length > 0 && (
            <Card className="p-5 space-y-3">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-[#171717]">
                Recent Lesson Summaries &amp; Recommended Practice
              </h2>
              <div className="divide-y divide-[#E7E5E0] text-sm">
                {recentExecuted.slice(0, 8).map((s) => (
                  <div key={s.id} className="py-2.5 space-y-1">
                    <p className="font-medium text-[#171717]">
                      {s.scheduledDate} ({s.programId})
                    </p>
                    {s.contentCovered && (
                      <p className="text-xs text-[#555555]">
                        <strong>Covered:</strong> {s.contentCovered}
                      </p>
                    )}
                    {s.recommendedPractice && (
                      <p className="text-xs text-[#9A7B47]">
                        <strong>Practice:</strong> {s.recommendedPractice}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
