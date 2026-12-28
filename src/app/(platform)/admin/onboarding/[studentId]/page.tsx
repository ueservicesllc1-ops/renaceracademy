"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Alert } from "@/components/ui/Alert";
import { ProgressBar } from "@/components/ui/ProgressBar";
import type {
  AdmissionDocumentRecord,
  OnboardingTaskKey,
  StudentOnboardingDocument,
} from "@/lib/db/admissions-lifecycle-models";

interface AdminOnboardingDetail {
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
  auditHistory: Array<{
    id: string;
    action: string;
    actorUid: string;
    actorRole: string;
    summary: string;
    createdAt: string;
  }>;
}

export default function AdminStudentOnboardingDetailPage() {
  const params = useParams<{ studentId: string }>();
  const studentId = params?.studentId ?? "";

  const [data, setData] = useState<AdminOnboardingDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [reasonByTask, setReasonByTask] = useState<Record<string, string>>({});
  const [docNoteById, setDocNoteById] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!studentId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/onboarding/${studentId}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Failed to load onboarding detail");
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load detail");
    } finally {
      setLoading(false);
    }
  }, [studentId]);

  useEffect(() => {
    load();
  }, [load]);

  async function toggleTask(taskKey: OnboardingTaskKey, completed: boolean) {
    const reason = (reasonByTask[taskKey] ?? "").trim();
    if (reason.length < 5) {
      setError("An explicit administrative reason (min 5 characters) is required to modify any onboarding task.");
      return;
    }

    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/onboarding/${studentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ taskKey, completed, notes: reason }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Failed to update task");
      setNotice(`Task "${taskKey}" marked ${completed ? "completed" : "reopened"} and logged to audit trail.`);
      setReasonByTask((prev) => ({ ...prev, [taskKey]: "" }));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed");
    } finally {
      setBusy(false);
    }
  }

  async function reviewDocument(
    documentId: string,
    status: "approved" | "rejected" | "reupload_requested"
  ) {
    const reviewNotes = (docNoteById[documentId] ?? "").trim();
    if (reviewNotes.length < 3) {
      setError("Please enter review notes before approving, rejecting, or requesting re-upload.");
      return;
    }

    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/admissions/documents", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ documentId, status, reviewNotes }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Document review failed");
      setNotice(`Document marked "${status}" with review history preserved.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Review failed");
    } finally {
      setBusy(false);
    }
  }

  async function downloadDocument(documentId: string) {
    try {
      const res = await fetch(
        `/api/admin/admissions/documents?downloadDocumentId=${encodeURIComponent(documentId)}`
      );
      const json = await res.json();
      if (!res.ok || !json.url) {
        throw new Error(json.error ?? "Signed download URL unavailable");
      }
      window.open(json.url, "_blank", "noopener,noreferrer");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate signed URL");
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <PageHeader title="Onboarding Detail" description="Loading student onboarding..." />
        <Card className="p-6 text-sm text-[#777777]">Loading...</Card>
      </div>
    );
  }

  if (!data?.onboarding) {
    return (
      <div className="space-y-4">
        <PageHeader title="Onboarding Detail" />
        <Alert variant="error" title="Not Found">
          {error ?? "Onboarding checklist not found for this student."}
        </Alert>
        <Link href="/admin/onboarding" className="text-sm text-[#C5A46D] hover:underline">
          &larr; Back to Onboarding Directory
        </Link>
      </div>
    );
  }

  const { student, onboarding, documents, auditHistory } = data;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Onboarding: ${student?.fullName ?? studentId}`}
        description={`Student ID: ${studentId} • ${student?.email ?? ""}`}
        actions={
          <Link href="/admin/onboarding" className="text-xs font-medium text-[#C5A46D] hover:underline">
            &larr; Back to Directory
          </Link>
        }
      />

      {error && (
        <Alert variant="error" title="Error">
          {error}
        </Alert>
      )}
      {notice && (
        <Alert variant="success" title="Saved">
          {notice}
        </Alert>
      )}

      <Card className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-wider text-[#777777]">Mandatory Completion</p>
            <p className="text-2xl font-semibold text-[#171717]">
              {onboarding.completionPercentage}% ({onboarding.completedMandatoryCount}/{onboarding.totalMandatoryCount})
            </p>
          </div>
          <Badge variant={onboarding.isComplete ? "success" : "warning"}>
            {onboarding.isComplete ? "Onboarding Complete" : "In Progress"}
          </Badge>
        </div>
        <div className="mt-3">
          <ProgressBar value={onboarding.completionPercentage} />
        </div>
      </Card>

      {/* Task Management */}
      <Card className="p-5 space-y-4">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-[#171717]">
          Checklist Tasks (Audited Administrative Actions)
        </h2>
        <div className="divide-y divide-[#E7E5E0]">
          {onboarding.tasks.map((task) => (
            <div key={task.key} className="py-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-[#171717]">{task.label}</span>
                  <Badge variant={task.mandatory ? "warning" : "default"}>
                    {task.mandatory ? "Mandatory" : "Optional"}
                  </Badge>
                  <Badge variant={task.completed ? "success" : "default"}>
                    {task.completed ? "Completed" : "Pending"}
                  </Badge>
                </div>
                {task.completedByUid && (
                  <span className="text-xs text-[#777777]">
                    Completed by {task.completedByUid} {task.completedAt ? `on ${task.completedAt.slice(0, 10)}` : ""}
                  </span>
                )}
              </div>
              {task.notes && (
                <p className="text-xs text-[#555555]">Recorded note: {task.notes}</p>
              )}
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex-1 min-w-[220px]">
                  <Input
                    placeholder="Explicit administrative reason (min 5 chars)..."
                    value={reasonByTask[task.key] ?? ""}
                    onChange={(e) =>
                      setReasonByTask((prev) => ({ ...prev, [task.key]: e.target.value }))
                    }
                  />
                </div>
                {task.completed ? (
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={busy}
                    onClick={() => toggleTask(task.key, false)}
                  >
                    Reopen Task
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    variant="gold"
                    disabled={busy}
                    onClick={() => toggleTask(task.key, true)}
                  >
                    Mark Completed
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* Documents Review */}
      <Card className="p-5 space-y-4">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-[#171717]">
          Uploaded Documents &amp; Review
        </h2>
        {documents.length === 0 ? (
          <p className="text-sm text-[#777777]">No documents uploaded for this student yet.</p>
        ) : (
          <div className="divide-y divide-[#E7E5E0]">
            {documents.map((doc) => (
              <div key={doc.id} className="py-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-medium text-[#171717]">
                      {doc.fileName} (v{doc.version})
                    </p>
                    <p className="text-xs text-[#777777]">
                      Type: {doc.documentType} &bull; Upload: {doc.uploadStatus} &bull; Review: {doc.status}
                    </p>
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
                    {doc.uploadStatus === "uploaded" && (
                      <Button size="sm" variant="secondary" onClick={() => downloadDocument(doc.id)}>
                        Temporary Signed View
                      </Button>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex-1 min-w-[220px]">
                    <Input
                      placeholder="Document review note..."
                      value={docNoteById[doc.id] ?? ""}
                      onChange={(e) =>
                        setDocNoteById((prev) => ({ ...prev, [doc.id]: e.target.value }))
                      }
                    />
                  </div>
                  <Button size="sm" variant="gold" disabled={busy} onClick={() => reviewDocument(doc.id, "approved")}>
                    Approve
                  </Button>
                  <Button size="sm" variant="secondary" disabled={busy} onClick={() => reviewDocument(doc.id, "reupload_requested")}>
                    Request Re-upload
                  </Button>
                  <Button size="sm" variant="danger" disabled={busy} onClick={() => reviewDocument(doc.id, "rejected")}>
                    Reject
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Audit History */}
      <Card className="p-5 space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-[#171717]">
          Audit History
        </h2>
        {auditHistory.length === 0 ? (
          <p className="text-sm text-[#777777]">No audit entries recorded yet.</p>
        ) : (
          <div className="divide-y divide-[#E7E5E0] text-xs">
            {auditHistory.map((entry) => (
              <div key={entry.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <div>
                  <span className="font-medium text-[#171717]">{entry.summary}</span>
                  <span className="ml-2 text-[#777777]">({entry.action})</span>
                </div>
                <span className="text-[#777777]">
                  {entry.actorRole} &bull; {entry.actorUid} &bull; {entry.createdAt.slice(0, 19)}
                </span>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
