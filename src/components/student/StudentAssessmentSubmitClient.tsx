"use client";

import * as React from "react";
import {
  SUBMISSION_TYPES,
  type AssessmentSubmissionDocument,
} from "@/lib/db/assessment-models";
import {
  Alert,
  Badge,
  Button,
  Card,
  FormField,
  Input,
  Select,
  Textarea,
  useNotifications,
} from "@/components/ui";
import { CampusMediaUploadWidget } from "@/components/lms/CampusMediaUploadWidget";

export function StudentAssessmentSubmitClient({
  assessmentId,
  programId = "piano",
  acceptingSubmissions,
  initialSubmission,
}: {
  assessmentId: string;
  programId?: string;
  acceptingSubmissions: boolean;
  initialSubmission: AssessmentSubmissionDocument | null;
}) {
  const { notify } = useNotifications();
  const [submission, setSubmission] = React.useState<AssessmentSubmissionDocument | null>(
    initialSubmission
  );
  const [submissionType, setSubmissionType] = React.useState<string>(
    initialSubmission?.submissionType ?? "audio_reference"
  );
  const [writtenResponse, setWrittenResponse] = React.useState(
    initialSubmission?.writtenResponse ?? ""
  );
  const [externalUrl, setExternalUrl] = React.useState(
    initialSubmission?.externalUrl ?? ""
  );
  const [fileName, setFileName] = React.useState(initialSubmission?.fileName ?? "");
  const [uploadedMediaAssetId, setUploadedMediaAssetId] = React.useState<string | null>(
    initialSubmission?.mediaAssetId ?? null
  );
  const [submitting, setSubmitting] = React.useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch(`/api/student/assessments/${assessmentId}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          submissionType,
          writtenResponse,
          externalUrl: externalUrl.trim() || null,
          fileName: fileName.trim() || null,
          mediaAssetId: uploadedMediaAssetId,
          storageKey: null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to submit assessment");
      setSubmission(data.submission);
      notify({
        title: "Submission recorded",
        message: `Revision #${data.submission.revisionCount} saved (${data.submission.status}). Submitting does not automatically grant a passing grade; your teacher will review and evaluate.`,
        tone: "success",
      });
    } catch (err) {
      notify({
        title: "Submission failed",
        message: err instanceof Error ? err.message : "Could not submit work",
        tone: "error",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {submission && (
        <Card className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-medium text-charcoal">
                Current Status: {submission.status.replace(/_/g, " ")}
              </p>
              <p className="text-xs text-neutral-gray">
                Revisions preserved: {submission.revisionCount}
                {submission.uploadVerified ? " · Verified private B2 recording/file attached" : ""}
              </p>
            </div>
            <Badge variant={submission.status === "evaluated" ? "success" : "default"}>
              {submission.status.replace(/_/g, " ")}
            </Badge>
          </div>
          {submission.returnReason && (
            <Alert variant="warning" title="Returned for Revision">
              {submission.returnReason}
            </Alert>
          )}
          {submission.history && submission.history.length > 0 && (
            <div className="border-t border-border-gray pt-3">
              <p className="text-xs font-medium uppercase tracking-wider text-neutral-gray mb-2">
                Preserved Submission History
              </p>
              <div className="space-y-1.5 text-xs text-charcoal">
                {submission.history.map((h) => (
                  <div key={h.revisionNumber} className="flex flex-wrap items-center justify-between gap-2">
                    <span>
                      Rev #{h.revisionNumber} &bull; {h.submissionType.replace(/_/g, " ")}
                      {h.fileName ? ` · ${h.fileName}` : ""}
                      {h.mediaAssetId ? " (Private B2)" : ""}
                    </span>
                    <span className="text-neutral-gray">
                      {h.submittedAt.slice(0, 19)} ({h.statusAtSubmission})
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>
      )}

      {acceptingSubmissions ? (
        <Card className="space-y-5">
          <div>
            <h3 className="font-serif text-lg text-charcoal">
              {submission ? "Submit Updated Revision" : "Submit Practical or Written Work"}
            </h3>
            <p className="mt-1 text-xs text-neutral-gray">
              Upload your audio recording, video performance, or PDF sheet music to private Backblaze B2 storage, then submit your revision below. All previous versions are preserved.
            </p>
          </div>

          <CampusMediaUploadWidget
            scope="assignment_submission"
            ownerId={assessmentId}
            programId={programId}
            visibility="assigned_teachers"
            label="Step 1 (Optional): Upload Practical Audio, Video, or PDF Recording"
            onUploaded={(assetId) => {
              setUploadedMediaAssetId(assetId);
              notify({
                title: "Recording verified in storage",
                message: "Your private upload is ready. Click 'Submit Work' below to attach it to your revision.",
                tone: "success",
              });
            }}
          />

          <form onSubmit={handleSubmit} className="space-y-4">
            <FormField label="Submission Type" required>
              <Select
                value={submissionType}
                onChange={(e) => setSubmissionType(e.target.value)}
                options={SUBMISSION_TYPES.map((t) => ({
                  value: t,
                  label: t.replace(/_/g, " "),
                }))}
              />
            </FormField>

            <FormField label="Written Response / Performance Notes">
              <Textarea
                rows={4}
                value={writtenResponse}
                onChange={(e) => setWrittenResponse(e.target.value)}
                placeholder="Write your response or describe your recorded performance..."
              />
            </FormField>

            <FormField label="External Recording URL (HTTPS, optional)">
              <Input
                type="url"
                value={externalUrl}
                onChange={(e) => setExternalUrl(e.target.value)}
                placeholder="https://..."
              />
            </FormField>

            <FormField label="Supporting File Label (optional)">
              <Input
                value={fileName}
                onChange={(e) => setFileName(e.target.value)}
                placeholder="e.g., scale_etude_take2.mp3"
              />
            </FormField>

            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-neutral-gray">
                {uploadedMediaAssetId
                  ? `Verified media attached (${uploadedMediaAssetId.slice(0, 8)}...)`
                  : "No private B2 file attached yet"}
              </span>
              <Button type="submit" disabled={submitting}>
                {submitting ? "Submitting..." : "Submit Work"}
              </Button>
            </div>
          </form>
        </Card>
      ) : (
        <Alert variant="info" title="Submissions Closed">
          This assessment is not currently accepting new submissions.
        </Alert>
      )}
    </div>
  );
}
