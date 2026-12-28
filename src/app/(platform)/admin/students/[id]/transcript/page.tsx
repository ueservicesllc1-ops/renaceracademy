"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Alert } from "@/components/ui/Alert";
import { AcademicTranscriptView } from "@/components/certificates/AcademicTranscriptView";
import type { OfficialAcademicTranscript } from "@/lib/db/certificates-models";

export default function AdminStudentTranscriptPage() {
  const params = useParams<{ id: string }>();
  const studentId = params?.id ?? "";
  const [transcript, setTranscript] = useState<OfficialAcademicTranscript | null>(
    null
  );
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!studentId) return;
    fetch(`/api/admin/students/${studentId}/transcript`)
      .then((r) => r.json())
      .then((json) => {
        if (json.error) throw new Error(json.error);
        setTranscript(json.transcript);
      })
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Failed to load transcript")
      );
  }, [studentId]);

  return (
    <div className="space-y-6">
      <div className="print:hidden">
        <PageHeader
          title="Official Student Academic Transcript"
          description="Derived strictly from authoritative published grades, competencies, attendance, and valid issued credentials."
        />
      </div>
      {error && (
        <Alert variant="error" title="Error">
          {error}
        </Alert>
      )}
      {!transcript && !error ? (
        <Card className="p-6 text-sm text-[#777777]">
          Generating official transcript...
        </Card>
      ) : (
        transcript && <AcademicTranscriptView transcript={transcript} />
      )}
    </div>
  );
}
