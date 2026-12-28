"use client";

import React, { useEffect, useState } from "react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Select } from "@/components/ui/Select";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Alert } from "@/components/ui/Alert";
import { EmptyState } from "@/components/ui/EmptyState";
import { PrintableCertificateView } from "@/components/certificates/PrintableCertificateView";
import { AcademicTranscriptView } from "@/components/certificates/AcademicTranscriptView";
import type {
  CertificateSnapshotV1,
  CertificateStatus,
  CredentialCategory,
  OfficialAcademicTranscript,
} from "@/lib/db/certificates-models";
import type { ParentOverviewChildCard } from "@/lib/portals/portal-unification";

interface ParentDocumentsResponse {
  certificates: Array<{
    id: string;
    certificateNumber: string;
    verificationCode: string;
    credentialCategory: CredentialCategory;
    status: CertificateStatus;
    snapshot: CertificateSnapshotV1;
    issuedAt: string;
  }>;
  transcript: OfficialAcademicTranscript;
  documents: Array<{
    id: string;
    documentType: string;
    fileName: string;
    status: string;
    createdAt: string;
  }>;
}

export default function ParentDocumentsPage() {
  const [children, setChildren] = useState<ParentOverviewChildCard[]>([]);
  const [studentId, setStudentId] = useState("");
  const [data, setData] = useState<ParentDocumentsResponse | null>(null);
  const [loadingChildren, setLoadingChildren] = useState(true);
  const [loadingDocs, setLoadingDocs] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"certificates" | "transcript" | "documents">(
    "certificates"
  );

  useEffect(() => {
    fetch("/api/parent/overview")
      .then((r) => r.json())
      .then((json) => {
        const list: ParentOverviewChildCard[] = json.children ?? [];
        setChildren(list);
        if (list.length > 0) setStudentId(list[0].studentId);
      })
      .catch(() => setError("Failed to load linked children"))
      .finally(() => setLoadingChildren(false));
  }, []);

  useEffect(() => {
    if (!studentId) return;
    setLoadingDocs(true);
    setError(null);
    fetch(`/api/parent/children/${encodeURIComponent(studentId)}/documents`)
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error ?? "Access denied");
        setData(json);
      })
      .catch((err) => {
        setData(null);
        setError(err instanceof Error ? err.message : "Failed to load documents");
      })
      .finally(() => setLoadingDocs(false));
  }, [studentId]);

  return (
    <div className="space-y-6">
      <div className="print:hidden">
        <PageHeader
          title="Family Documents, Certificates & Transcripts"
          description="Select a verified linked child to inspect their official certificates, bilingual academic transcript, and approved enrollment documents."
        />
      </div>

      {error && (
        <Alert variant="error" title="Access Restricted">
          {error}
        </Alert>
      )}

      {loadingChildren ? (
        <Card className="p-6 text-sm text-[#777777]">Loading linked students...</Card>
      ) : children.length === 0 ? (
        <EmptyState
          title="No verified linked students"
          description="Documents and certificates appear once administration verifies your guardian relationship."
        />
      ) : (
        <>
          <Card className="p-4 print:hidden">
            <div className="max-w-sm">
              <Select
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
                options={children.map((c) => ({
                  value: c.studentId,
                  label: `${c.fullName} (${c.studentCode})`,
                }))}
              />
            </div>
          </Card>

          {loadingDocs ? (
            <Card className="p-6 text-sm text-[#777777]">
              Loading child documents and credentials...
            </Card>
          ) : (
            data && (
              <div className="space-y-5">
                <div className="flex flex-wrap gap-2 print:hidden">
                  <Button
                    size="sm"
                    variant={activeTab === "certificates" ? "primary" : "secondary"}
                    onClick={() => setActiveTab("certificates")}
                  >
                    Certificates ({data.certificates.length})
                  </Button>
                  <Button
                    size="sm"
                    variant={activeTab === "transcript" ? "primary" : "secondary"}
                    onClick={() => setActiveTab("transcript")}
                  >
                    Official Transcript
                  </Button>
                  <Button
                    size="sm"
                    variant={activeTab === "documents" ? "primary" : "secondary"}
                    onClick={() => setActiveTab("documents")}
                  >
                    Enrollment Documents ({data.documents.length})
                  </Button>
                </div>

                {activeTab === "certificates" &&
                  (data.certificates.length === 0 ? (
                    <Card className="p-6 text-sm text-[#777777]">
                      No official certificates issued for this student yet.
                    </Card>
                  ) : (
                    <div className="space-y-6">
                      {data.certificates.map((c) => (
                        <PrintableCertificateView
                          key={c.id}
                          snapshot={c.snapshot}
                          status={c.status}
                        />
                      ))}
                    </div>
                  ))}

                {activeTab === "transcript" && (
                  <AcademicTranscriptView transcript={data.transcript} />
                )}

                {activeTab === "documents" && (
                  <Card className="divide-y divide-[#E7E5E0] p-0">
                    {data.documents.length === 0 ? (
                      <p className="p-5 text-sm text-[#777777]">
                        No enrollment or authorization documents on file yet.
                      </p>
                    ) : (
                      data.documents.map((doc) => (
                        <div
                          key={doc.id}
                          className="flex flex-wrap items-center justify-between gap-2 p-4 text-sm"
                        >
                          <div>
                            <p className="font-medium text-[#171717]">{doc.fileName}</p>
                            <p className="text-xs text-[#777777]">
                              {doc.documentType} &bull; {doc.createdAt.slice(0, 10)}
                            </p>
                          </div>
                          <Badge
                            variant={
                              doc.status === "approved"
                                ? "success"
                                : doc.status === "rejected"
                                  ? "error"
                                  : "warning"
                            }
                          >
                            {doc.status}
                          </Badge>
                        </div>
                      ))
                    )}
                  </Card>
                )}
              </div>
            )
          )}
        </>
      )}
    </div>
  );
}
