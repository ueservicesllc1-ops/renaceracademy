"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { EmptyState } from "@/components/ui/EmptyState";
import { DocumentUploadWidget } from "@/components/admissions/DocumentUploadWidget";
import type {
  AdmissionDocumentRecord,
  OnboardingTaskState,
  StudentOnboardingDocument,
} from "@/lib/db/admissions-lifecycle-models";

interface ParentOnboardingResponse {
  student: {
    id: string;
    fullName: string;
    enrollmentStatus: string;
    currentAcademicLevel: string;
    modality: string;
  };
  onboarding: StudentOnboardingDocument | null;
  guardianTasks: OnboardingTaskState[];
  documents: Array<Omit<AdmissionDocumentRecord, "storageKey">>;
  enrollments: Array<{
    id: string;
    programId: string;
    academicLevelId: string;
    academicPeriodId: string;
    modality: string;
    enrollmentStatus: string;
    paymentStatus: string;
  }>;
}

export default function ParentChildOnboardingPage() {
  const params = useParams<{ studentId: string }>();
  const studentId = params?.studentId ?? "";

  const [data, setData] = useState<ParentOnboardingResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [replacingDocId, setReplacingDocId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!studentId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/parent/children/${studentId}/onboarding`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Access denied or unable to load onboarding");
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load child onboarding");
    } finally {
      setLoading(false);
    }
  }, [studentId]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) {
    return (
      <div className="space-y-4">
        <PageHeader title="Family Onboarding" description="Verifying guardian authorization..." />
        <Card className="p-6 text-sm text-[#777777]">Loading child onboarding status...</Card>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="space-y-4">
        <PageHeader
          title="Family Onboarding"
          description="Verified guardian authorization is required to view student onboarding."
        />
        <Alert variant="error" title="Access Restricted">
          {error ?? "Unable to access this student's onboarding checklist."}
        </Alert>
        <Link href="/parent/my-children" className="inline-block text-sm font-medium text-[#C5A46D] hover:underline">
          &larr; Return to My Children
        </Link>
      </div>
    );
  }

  const { student, onboarding, guardianTasks, documents, enrollments } = data;
  const uploadAppId = onboarding?.applicationId ?? `onboarding_${student.id}`;
  const outstandingActions = (onboarding?.tasks ?? []).filter(
    (t) => t.mandatory && !t.completed
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Onboarding: ${student.fullName}`}
        description="Review enrollment requirements, guardian tasks, and submit required authorization documents."
        actions={
          <Link href="/parent/my-children" className="text-xs font-medium text-[#C5A46D] hover:underline">
            &larr; Back to My Children
          </Link>
        }
      />

      {!onboarding ? (
        <EmptyState
          title="No onboarding checklist initialized"
          description="This student does not currently have an active onboarding checklist."
        />
      ) : (
        <>
          {/* Progress Summary */}
          <div className="grid gap-4 md:grid-cols-3">
            <Card className="p-4">
              <p className="text-xs uppercase tracking-wider text-[#777777]">Overall Progress</p>
              <p className="mt-1 text-2xl font-semibold text-[#171717]">
                {onboarding.completionPercentage}%
              </p>
              <div className="mt-2">
                <ProgressBar value={onboarding.completionPercentage} />
              </div>
              <p className="mt-1 text-xs text-[#777777]">
                {onboarding.completedMandatoryCount} of {onboarding.totalMandatoryCount} mandatory items completed
              </p>
            </Card>

            <Card className="p-4">
              <p className="text-xs uppercase tracking-wider text-[#777777]">Outstanding Mandatory Actions</p>
              <p className="mt-1 text-2xl font-semibold text-[#171717]">
                {outstandingActions.length}
              </p>
              <p className="mt-1 text-xs text-[#777777]">
                Enrollment activation requires all mandatory onboarding steps to be completed.
              </p>
            </Card>

            <Card className="p-4">
              <p className="text-xs uppercase tracking-wider text-[#777777]">Enrollment Status</p>
              <div className="mt-2">
                <Badge variant={student.enrollmentStatus === "active" ? "success" : "warning"}>
                  {student.enrollmentStatus}
                </Badge>
              </div>
              <p className="mt-2 text-xs text-[#777777]">
                Level: {student.currentAcademicLevel} &bull; Modality: {student.modality}
              </p>
            </Card>
          </div>

          {/* Guardian-Specific Tasks */}
          <Card className="p-5 space-y-3">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-[#171717]">
              Guardian &amp; Enrollment Responsibilities
            </h2>
            <p className="text-xs text-[#777777]">
              As a verified parent or legal guardian, please review these enrollment, documentation, and billing items.
            </p>
            <div className="divide-y divide-[#E7E5E0]">
              {guardianTasks.map((task) => (
                <div key={task.key} className="flex items-center justify-between py-3 text-sm">
                  <div>
                    <p className="font-medium text-[#171717]">{task.label}</p>
                    {task.notes && <p className="text-xs text-[#777777]">{task.notes}</p>}
                  </div>
                  <Badge variant={task.completed ? "success" : task.mandatory ? "warning" : "default"}>
                    {task.completed ? "Completed" : task.mandatory ? "Pending" : "Optional"}
                  </Badge>
                </div>
              ))}
            </div>
          </Card>

          {/* Enrollment Records */}
          {enrollments.length > 0 && (
            <Card className="p-5 space-y-3">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-[#171717]">
                Program Enrollment Details
              </h2>
              <div className="grid gap-3 md:grid-cols-2">
                {enrollments.map((e) => (
                  <div key={e.id} className="rounded-sm border border-[#E7E5E0] p-3 text-sm">
                    <div className="flex items-center justify-between">
                      <span className="font-medium capitalize">
                        {e.programId.replace(/_/g, " ")} ({e.academicLevelId})
                      </span>
                      <Badge variant={e.enrollmentStatus === "active" ? "success" : "warning"}>
                        {e.enrollmentStatus}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-[#777777]">
                      Academic Period: {e.academicPeriodId} &bull; Payment: {e.paymentStatus}
                    </p>
                  </div>
                ))}
              </div>
              <Link href="/parent/payments" className="inline-block text-xs font-medium text-[#C5A46D] hover:underline">
                Review Family Payments &amp; Invoices &rarr;
              </Link>
            </Card>
          )}

          {/* Guardian Document Submission */}
          <Card className="p-5 space-y-4">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-[#171717]">
              Required Guardian &amp; Student Documents
            </h2>
            <DocumentUploadWidget
              applicationId={uploadAppId}
              studentId={student.id}
              defaultDocumentType="guardian_authorization"
              replacesDocumentId={replacingDocId}
              onUploaded={() => {
                setReplacingDocId(null);
                load();
              }}
            />

            {documents.length === 0 ? (
              <p className="text-sm text-[#777777]">No documents submitted yet.</p>
            ) : (
              <div className="divide-y divide-[#E7E5E0]">
                {documents.map((doc) => (
                  <div key={doc.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                    <div>
                      <p className="font-medium text-[#171717]">
                        {doc.fileName} <span className="text-xs text-[#777777]">(v{doc.version})</span>
                      </p>
                      <p className="text-xs text-[#777777]">
                        Type: {doc.documentType} &bull; Upload: {doc.uploadStatus} &bull; Status: {doc.status}
                      </p>
                      {doc.reviewNotes && (
                        <p className="text-xs text-[#555555]">Review feedback: {doc.reviewNotes}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge
                        variant={
                          doc.status === "approved"
                            ? "success"
                            : doc.status === "rejected" || doc.status === "reupload_requested"
                              ? "error"
                              : "warning"
                        }
                      >
                        {doc.status}
                      </Badge>
                      {(doc.status === "rejected" || doc.status === "reupload_requested") && (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => setReplacingDocId(doc.id)}
                        >
                          Upload Replacement
                        </Button>
                      )}
                    </div>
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
