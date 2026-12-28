"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  APPLICATION_STATUSES,
  type ApplicationDocument,
} from "@/lib/db/admissions-lifecycle-models";
import { MODALITIES, OFFICIAL_ACADEMIC_LEVEL_IDS } from "@/lib/db/models";
import {
  Badge,
  Button,
  Card,
  FormField,
  Input,
  Select,
  Textarea,
  useNotifications,
} from "@/components/ui";

export function ApplicationReviewClient({
  application,
  canDecide,
}: {
  application: ApplicationDocument;
  canDecide: boolean;
}) {
  const router = useRouter();
  const { notify } = useNotifications();
  const [busy, setBusy] = React.useState(false);

  const [toStatus, setToStatus] = React.useState<string>(application.status);
  const [reason, setReason] = React.useState("");
  const [internalNotes, setInternalNotes] = React.useState(application.internalNotes);

  // Convert to enrollment fields
  const [academicPeriodId, setAcademicPeriodId] = React.useState("");
  const [tuitionPlanId, setTuitionPlanId] = React.useState("");
  const [levelId, setLevelId] = React.useState<string>(application.preferredAcademicLevel);
  const [modality, setModality] = React.useState<string>(application.preferredModality);

  const handleStatusUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch(
        `/api/admin/admissions/applications/${application.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ toStatus, reason, internalNotes }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Status update failed");
      notify({
        title: "Application updated",
        message: `Status transitioned to ${toStatus.replace(/_/g, " ")}.`,
        tone: "success",
      });
      router.refresh();
    } catch (err) {
      notify({
        title: "Transition failed",
        message: err instanceof Error ? err.message : "Could not update status",
        tone: "error",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleConvert = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch(
        `/api/admin/admissions/applications/${application.id}/convert`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            programId: application.programId,
            academicLevelId: levelId,
            academicPeriodId: academicPeriodId.trim(),
            modality,
            tuitionPlanId: tuitionPlanId.trim() || null,
            responsiblePayerType: application.isMinor ? "parent_guardian" : "student",
            initialEnrollmentStatus: "awaiting_payment",
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Conversion failed");
      notify({
        title: "Enrollment initiated",
        message: `Student ${data.studentId} & enrollment ${data.enrollmentId} created with onboarding checklist.`,
        tone: "success",
      });
      router.refresh();
    } catch (err) {
      notify({
        title: "Conversion failed",
        message: err instanceof Error ? err.message : "Could not convert application",
        tone: "error",
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <div className="mb-3 flex items-center justify-between">
          <h3 className="font-serif text-lg text-charcoal">
            Review & Status Transition
          </h3>
          <Badge variant={application.status === "accepted" ? "success" : "gold"}>
            {application.status.replace(/_/g, " ")}
          </Badge>
        </div>

        <form onSubmit={handleStatusUpdate} className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <FormField label="Next Status" required>
              <Select
                value={toStatus}
                onChange={(e) => setToStatus(e.target.value)}
                options={APPLICATION_STATUSES.filter((s) => {
                  if (
                    !canDecide &&
                    (s === "accepted" || s === "rejected" || s === "waitlisted")
                  ) {
                    return false;
                  }
                  return true;
                }).map((s) => ({ value: s, label: s.replace(/_/g, " ") }))}
              />
            </FormField>
            <FormField label="Reason / Decision Summary" required>
              <Input
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Documented academic or administrative reason"
                required
              />
            </FormField>
          </div>
          <FormField label="Internal Review Notes">
            <Textarea
              rows={3}
              value={internalNotes}
              onChange={(e) => setInternalNotes(e.target.value)}
            />
          </FormField>
          <div className="flex justify-end">
            <Button type="submit" disabled={busy}>
              {busy ? "Saving..." : "Record Review Decision"}
            </Button>
          </div>
        </form>
      </Card>

      {application.status === "accepted" && !application.convertedEnrollmentId && (
        <Card>
          <h3 className="mb-2 font-serif text-lg text-charcoal">
            Initiate Formal Enrollment & Onboarding
          </h3>
          <p className="mb-4 text-xs text-neutral-gray">
            Creates or links the student record, initializes the financial billing account with pricing snapshot, creates the enrollment in awaiting_payment status (never auto-charging tuition), and initializes the onboarding checklist.
          </p>
          <form onSubmit={handleConvert} className="grid gap-4 md:grid-cols-2">
            <FormField label="Academic Period ID" required>
              <Input
                value={academicPeriodId}
                onChange={(e) => setAcademicPeriodId(e.target.value)}
                placeholder="e.g., 2026-FALL"
                required
              />
            </FormField>
            <FormField label="Tuition Plan ID (optional)">
              <Input
                value={tuitionPlanId}
                onChange={(e) => setTuitionPlanId(e.target.value)}
                placeholder="Preserves agreed pricing snapshot"
              />
            </FormField>
            <FormField label="Assigned Academic Level" required>
              <Select
                value={levelId}
                onChange={(e) => setLevelId(e.target.value)}
                options={OFFICIAL_ACADEMIC_LEVEL_IDS.map((l) => ({ value: l, label: l }))}
              />
            </FormField>
            <FormField label="Modality" required>
              <Select
                value={modality}
                onChange={(e) => setModality(e.target.value)}
                options={MODALITIES.map((m) => ({ value: m, label: m.replace(/_/g, " ") }))}
              />
            </FormField>
            <div className="md:col-span-2 flex justify-end">
              <Button type="submit" disabled={busy}>
                Convert to Student & Initiate Enrollment
              </Button>
            </div>
          </form>
        </Card>
      )}
    </div>
  );
}
