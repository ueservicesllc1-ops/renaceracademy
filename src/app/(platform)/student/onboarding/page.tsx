"use client";

import React, { useCallback, useEffect, useState } from "react";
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
  StudentOnboardingDocument,
} from "@/lib/db/admissions-lifecycle-models";

interface StudentOnboardingResponse {
  student: {
    id: string;
    fullName: string;
    email: string;
    enrollmentStatus: string;
    currentAcademicLevel: string;
    modality: string;
  } | null;
  onboarding: StudentOnboardingDocument | null;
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
  classAssigned: boolean;
  classCount: number;
  lmsReady: boolean;
  financialRequirement: {
    hasOutstandingBalance: boolean;
    outstandingBalanceCents: number | null;
    currency: string;
    payerManagedByGuardian: boolean;
    status: string;
  } | null;
}

const TASK_HELP: Record<string, { guide: string; href?: string; linkLabel?: string }> = {
  application_accepted: { guide: "Your admissions application has been accepted by the academy." },
  student_account_created: { guide: "Your student portal account is active and linked." },
  student_profile_completed: {
    guide: "Verify your personal contact information and preferred language.",
    href: "/student/profile",
    linkLabel: "Go to Profile",
  },
  guardian_verified: { guide: "Minor students require administrative guardian verification." },
  documents_approved: { guide: "Upload requested admissions documents below for review." },
  tuition_plan_assigned: { guide: "Administration assigns your official tuition plan." },
  billing_account_created: {
    guide: "Your institutional billing account is initialized.",
    href: "/student/finances",
    linkLabel: "View Finances",
  },
  enrollment_confirmed: { guide: "Enrollment becomes active once mandatory requirements are satisfied." },
  academic_period_assigned: { guide: "Your academic term is assigned by administration." },
  program_assigned: {
    guide: "Your academic program and level are confirmed.",
    href: "/student/my-academic-program",
    linkLabel: "View Program",
  },
  class_assigned: {
    guide: "Administration assigns your class group and studio schedule.",
    href: "/student/my-classes",
    linkLabel: "My Classes",
  },
  initial_orientation_completed: {
    guide: "Review and acknowledge Renacer Music Academy academic and conduct policies.",
  },
};

export default function StudentOnboardingPage() {
  const [data, setData] = useState<StudentOnboardingResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [policyAccepted, setPolicyAccepted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [replacingDocId, setReplacingDocId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/student/onboarding");
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Failed to load onboarding");
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load onboarding");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function completeSelfTask(
    taskKey: "student_profile_completed" | "initial_orientation_completed"
  ) {
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/student/onboarding", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          taskKey,
          acknowledgedPolicy:
            taskKey === "initial_orientation_completed" ? policyAccepted : true,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Could not update task");
      setNotice("Onboarding task updated successfully.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update task");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <PageHeader title="Student Onboarding" description="Loading your onboarding checklist..." />
        <Card className="p-6 text-sm text-[#777777]">Loading onboarding progress...</Card>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="space-y-4">
        <PageHeader title="Student Onboarding" />
        <Alert variant="error" title="Error">
          {error}
        </Alert>
      </div>
    );
  }

  if (!data?.student || !data.onboarding) {
    return (
      <div className="space-y-4">
        <PageHeader
          title="Student Onboarding"
          description="Track your enrollment requirements, documents, and readiness."
        />
        <EmptyState
          title="No active onboarding checklist"
          description="Your student onboarding checklist will appear here once your accepted admissions application is converted into an enrollment."
        />
      </div>
    );
  }

  const { onboarding, documents, enrollments, classAssigned, classCount, lmsReady, financialRequirement } = data;
  const mandatoryTasks = onboarding.tasks.filter((t) => t.mandatory);
  const optionalTasks = onboarding.tasks.filter((t) => !t.mandatory);
  const uploadAppId = onboarding.applicationId ?? `onboarding_${data.student.id}`;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Student Onboarding"
        description={`Welcome, ${data.student.fullName}. Complete all mandatory requirements to finalize your enrollment activation.`}
      />

      {error && (
        <Alert variant="error" title="Action Error">
          {error}
        </Alert>
      )}
      {notice && (
        <Alert variant="success" title="Updated">
          {notice}
        </Alert>
      )}

      {/* Progress & Portal Readiness Summary */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card className="p-4">
          <p className="text-xs uppercase tracking-wider text-[#777777]">Onboarding Progress</p>
          <p className="mt-1 text-2xl font-semibold text-[#171717]">
            {onboarding.completionPercentage}%
          </p>
          <div className="mt-2">
            <ProgressBar value={onboarding.completionPercentage} />
          </div>
          <p className="mt-1 text-xs text-[#777777]">
            {onboarding.completedMandatoryCount} of {onboarding.totalMandatoryCount} mandatory tasks
          </p>
        </Card>

        <Card className="p-4">
          <p className="text-xs uppercase tracking-wider text-[#777777]">Class Assignment</p>
          <div className="mt-2">
            <Badge variant={classAssigned ? "success" : "warning"}>
              {classAssigned ? `Assigned (${classCount})` : "Pending Assignment"}
            </Badge>
          </div>
          <Link href="/student/my-classes" className="mt-3 inline-block text-xs font-medium text-[#C5A46D] hover:underline">
            View My Classes &rarr;
          </Link>
        </Card>

        <Card className="p-4">
          <p className="text-xs uppercase tracking-wider text-[#777777]">Virtual Campus (LMS)</p>
          <div className="mt-2">
            <Badge variant={lmsReady ? "success" : "default"}>
              {lmsReady ? "Access Ready" : "Pending Enrollment Activation"}
            </Badge>
          </div>
          <Link href="/student/learning" className="mt-3 inline-block text-xs font-medium text-[#C5A46D] hover:underline">
            Open Virtual Campus &rarr;
          </Link>
        </Card>

        <Card className="p-4">
          <p className="text-xs uppercase tracking-wider text-[#777777]">Financial Requirements</p>
          <div className="mt-2">
            {financialRequirement ? (
              <Badge variant={financialRequirement.hasOutstandingBalance ? "warning" : "success"}>
                {financialRequirement.hasOutstandingBalance
                  ? "Balance Pending"
                  : "No Outstanding Balance"}
              </Badge>
            ) : (
              <Badge variant="default">Billing Setup Pending</Badge>
            )}
          </div>
          <p className="mt-2 text-xs text-[#777777]">
            {financialRequirement?.payerManagedByGuardian
              ? "Billing is managed by your designated responsible payer."
              : financialRequirement?.outstandingBalanceCents !== null &&
                  financialRequirement?.outstandingBalanceCents !== undefined
                ? `Outstanding: ${(financialRequirement.outstandingBalanceCents / 100).toFixed(2)} ${financialRequirement.currency}`
                : "View your billing summary in Finances."}
          </p>
          <Link href="/student/finances" className="mt-2 inline-block text-xs font-medium text-[#C5A46D] hover:underline">
            Go to Finances &rarr;
          </Link>
        </Card>
      </div>

      {/* Enrollment Requirements */}
      <Card className="p-5">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-[#171717]">
          Enrollment Requirements
        </h2>
        {enrollments.length === 0 ? (
          <p className="mt-2 text-sm text-[#777777]">No active enrollment records yet.</p>
        ) : (
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            {enrollments.map((enr) => (
              <div key={enr.id} className="rounded-sm border border-[#E7E5E0] p-3 text-sm">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-[#171717] capitalize">
                    {enr.programId.replace(/_/g, " ")} &mdash; {enr.academicLevelId}
                  </span>
                  <Badge variant={enr.enrollmentStatus === "active" ? "success" : "warning"}>
                    {enr.enrollmentStatus}
                  </Badge>
                </div>
                <p className="mt-1 text-xs text-[#777777]">
                  Modality: {enr.modality} &bull; Period: {enr.academicPeriodId} &bull; Payment: {enr.paymentStatus}
                </p>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Mandatory Tasks */}
      <Card className="p-5 space-y-4">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-[#171717]">
          Mandatory Onboarding Tasks
        </h2>
        <div className="divide-y divide-[#E7E5E0]">
          {mandatoryTasks.map((task) => {
            const help = TASK_HELP[task.key];
            return (
              <div key={task.key} className="flex flex-wrap items-start justify-between gap-3 py-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-[#171717]">{task.label}</span>
                    <Badge variant={task.completed ? "success" : "warning"}>
                      {task.completed ? "Completed" : "Required"}
                    </Badge>
                  </div>
                  <p className="text-xs text-[#777777]">{help?.guide}</p>
                  {task.notes && (
                    <p className="text-xs text-[#555555]">Note: {task.notes}</p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {help?.href && (
                    <Link
                      href={help.href}
                      className="text-xs font-medium text-[#C5A46D] hover:underline"
                    >
                      {help.linkLabel}
                    </Link>
                  )}
                  {task.key === "student_profile_completed" && !task.completed && (
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={submitting}
                      onClick={() => completeSelfTask("student_profile_completed")}
                    >
                      Confirm Profile Complete
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Optional Tasks + Policy Acknowledgment */}
      <Card className="p-5 space-y-4">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-[#171717]">
          Additional Onboarding & Policy Acknowledgment
        </h2>
        <div className="divide-y divide-[#E7E5E0]">
          {optionalTasks.map((task) => (
            <div key={task.key} className="flex flex-wrap items-start justify-between gap-3 py-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-[#171717]">{task.label}</span>
                  <Badge variant={task.completed ? "success" : "default"}>
                    {task.completed ? "Completed" : "Optional"}
                  </Badge>
                </div>
                <p className="text-xs text-[#777777]">{TASK_HELP[task.key]?.guide}</p>
              </div>
              {task.key === "initial_orientation_completed" && !task.completed && (
                <div className="flex flex-col items-end gap-2">
                  <label className="flex items-center gap-2 text-xs text-[#171717]">
                    <input
                      type="checkbox"
                      checked={policyAccepted}
                      onChange={(e) => setPolicyAccepted(e.target.checked)}
                    />
                    I acknowledge Renacer Music Academy&apos;s academic and conduct policies.
                  </label>
                  <Button
                    size="sm"
                    variant="gold"
                    disabled={submitting || !policyAccepted}
                    onClick={() => completeSelfTask("initial_orientation_completed")}
                  >
                    Acknowledge &amp; Complete Orientation
                  </Button>
                </div>
              )}
            </div>
          ))}
        </div>
      </Card>

      {/* Document Upload & Review Status */}
      <Card className="p-5 space-y-4">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-[#171717]">
          Submitted Documents &amp; Uploads
        </h2>
        <DocumentUploadWidget
          applicationId={uploadAppId}
          studentId={data.student.id}
          replacesDocumentId={replacingDocId}
          onUploaded={() => {
            setReplacingDocId(null);
            load();
          }}
        />
        {documents.length === 0 ? (
          <p className="text-sm text-[#777777]">No documents uploaded yet.</p>
        ) : (
          <div className="divide-y divide-[#E7E5E0]">
            {documents.map((doc) => (
              <div key={doc.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <div>
                  <p className="font-medium text-[#171717]">
                    {doc.fileName} <span className="text-xs text-[#777777]">(v{doc.version})</span>
                  </p>
                  <p className="text-xs text-[#777777]">
                    Type: {doc.documentType} &bull; Upload: {doc.uploadStatus} &bull; Review: {doc.status}
                  </p>
                  {doc.reviewNotes && (
                    <p className="text-xs text-[#555555]">Reviewer note: {doc.reviewNotes}</p>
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
                      Replace Document
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
