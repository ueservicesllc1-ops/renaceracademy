"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Alert } from "@/components/ui/Alert";
import { EmptyState } from "@/components/ui/EmptyState";
import { AcademicTranscriptView } from "@/components/certificates/AcademicTranscriptView";
import type { OfficialAcademicTranscript } from "@/lib/db/certificates-models";

export default function StudentTranscriptPage() {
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
        setError(err instanceof Error ? err.message : "Failed to load transcript")
      )
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div className="print:hidden">
        <PageHeader
          title="My Official Academic Transcript"
          description="Bilingual institutional record of your enrollments, published grades, competencies, attendance, and official credentials."
          actions={
            <Link
              href="/student/certificates"
              className="text-xs font-medium text-[#C5A46D] hover:underline"
            >
              &larr; Back to Certificates
            </Link>
          }
        />
      </div>
      {error && (
        <Alert variant="error" title="Error">
          {error}
        </Alert>
      )}
      {loading ? (
        <Card className="p-6 text-sm text-[#777777]">Loading transcript...</Card>
      ) : !transcript ? (
        <EmptyState
          title="Transcript not available yet"
          description="Your official academic transcript will appear once your student profile and enrollment are active."
        />
      ) : (
        <AcademicTranscriptView transcript={transcript} />
      )}
    </div>
  );
}
