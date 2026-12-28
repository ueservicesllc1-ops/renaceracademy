"use client";

import * as React from "react";
import type {
  AssessmentDocument,
  AssessmentResultDocument,
  AssessmentRubricDocument,
  AssessmentSubmissionDocument,
  RubricCriterionScore,
} from "@/lib/db/assessment-models";
import { RUBRIC_PERFORMANCE_LEVELS } from "@/lib/db/assessment-models";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  FormField,
  Input,
  LoadingState,
  Select,
  Textarea,
  useNotifications,
} from "@/components/ui";
import { MusicCampusPlayer } from "@/components/lms/MusicCampusPlayer";

export function TeacherEvaluationWorkspaceClient({
  assessmentId,
}: {
  assessmentId: string;
}) {
  const { notify } = useNotifications();
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [assessment, setAssessment] = React.useState<AssessmentDocument | null>(null);
  const [rubric, setRubric] = React.useState<AssessmentRubricDocument | null>(null);
  const [submissions, setSubmissions] = React.useState<AssessmentSubmissionDocument[]>([]);
  const [results, setResults] = React.useState<AssessmentResultDocument[]>([]);

  const [selectedStudentId, setSelectedStudentId] = React.useState("");
  const [rawScore, setRawScore] = React.useState("85");
  const [rubricScores, setRubricScores] = React.useState<RubricCriterionScore[]>([]);
  const [publicFeedback, setPublicFeedback] = React.useState("");
  const [privateTeacherNotes, setPrivateTeacherNotes] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [activeMedia, setActiveMedia] = React.useState<{
    assetId: string;
    url: string;
    mimeType: string;
    title: string;
  } | null>(null);
  const [loadingMediaId, setLoadingMediaId] = React.useState<string | null>(null);

  const openSubmittedMedia = async (mediaAssetId: string) => {
    setLoadingMediaId(mediaAssetId);
    try {
      const res = await fetch(
        `/api/campus/media/signed-url?mediaAssetId=${encodeURIComponent(mediaAssetId)}`
      );
      const json = await res.json();
      if (!res.ok || !json.url) {
        throw new Error(json.error ?? "Signed media URL is unavailable");
      }
      if (
        String(json.mimeType ?? "").startsWith("audio/") ||
        String(json.mimeType ?? "").startsWith("video/")
      ) {
        setActiveMedia({
          assetId: mediaAssetId,
          url: json.url,
          mimeType: String(json.mimeType ?? "audio/mpeg"),
          title: String(json.title ?? "Student Practical Submission"),
        });
      } else {
        window.open(json.url, "_blank", "noopener,noreferrer");
      }
    } catch (err) {
      notify({
        title: "Media unavailable",
        message: err instanceof Error ? err.message : "Could not authorize media",
        tone: "error",
      });
    } finally {
      setLoadingMediaId(null);
    }
  };

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/assessments/${assessmentId}`);
      if (!res.ok) throw new Error("Failed to load evaluation workspace");
      const data = await res.json();
      setAssessment(data.assessment);
      setRubric(data.rubric ?? null);
      setSubmissions(data.submissions ?? []);
      setResults(data.results ?? []);
      if (data.rubric?.criteria?.length) {
        setRubricScores(
          data.rubric.criteria.map((c: { id: string; maxPoints: number }) => ({
            criterionId: c.id,
            pointsAwarded: c.maxPoints,
            performanceLevel: "proficient",
            comment: "",
          }))
        );
      }
      if (!selectedStudentId && data.submissions?.[0]?.studentId) {
        setSelectedStudentId(data.submissions[0].studentId);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load workspace");
    } finally {
      setLoading(false);
    }
  }, [assessmentId, selectedStudentId]);

  React.useEffect(() => {
    void load();
  }, [load]);

  const submitEvaluation = async (
    action: "save_draft" | "publish" | "return_for_revision"
  ) => {
    if (!selectedStudentId.trim()) {
      notify({
        title: "Select a student",
        message: "Enter or select a student ID from your assigned class.",
        tone: "error",
      });
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(`/api/teacher/assessments/${assessmentId}/evaluate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId: selectedStudentId.trim(),
          action,
          rawScore: rubric?.criteria.length ? undefined : Number(rawScore),
          rubricScores: rubric?.criteria.length ? rubricScores : [],
          publicFeedback,
          privateTeacherNotes,
          returnReason: action === "return_for_revision" ? publicFeedback : "",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Evaluation failed");
      notify({
        title:
          action === "publish"
            ? "Grade published"
            : action === "return_for_revision"
              ? "Returned for revision"
              : "Draft saved",
        message: "Evaluation recorded and gradebook updated.",
        tone: "success",
      });
      await load();
    } catch (e) {
      notify({
        title: "Evaluation failed",
        message: e instanceof Error ? e.message : "Could not save evaluation",
        tone: "error",
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingState label="Loading evaluation workspace..." />;
  if (error || !assessment) {
    return (
      <ErrorState
        title="Workspace unavailable"
        description={error ?? "Assessment not found"}
        onRetry={load}
      />
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <h3 className="font-serif text-lg text-charcoal">{assessment.title}</h3>
        <p className="mt-1 text-sm text-neutral-gray">
          {assessment.programId} · {assessment.academicLevelId} · Max {assessment.maxScore} · Pass {assessment.passingScore} · Weight {assessment.weight}%
        </p>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <h4 className="mb-3 font-serif text-base text-charcoal">
            Student Submissions ({submissions.length})
          </h4>
          {submissions.length === 0 ? (
            <EmptyState
              title="No student submissions yet"
              description="You can still enter a student ID directly for in-class practical evaluations."
            />
          ) : (
            <div className="space-y-2">
              {submissions.map((sub) => (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => setSelectedStudentId(sub.studentId)}
                  className={`w-full rounded border p-3 text-left transition-colors ${
                    selectedStudentId === sub.studentId
                      ? "border-gold-600 bg-warm-ivory"
                      : "border-border-gray hover:bg-warm-ivory/50"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-charcoal">
                      Student: {sub.studentId}
                    </span>
                    <Badge variant={sub.status === "evaluated" ? "success" : "default"}>
                      {sub.status.replace(/_/g, " ")} (rev #{sub.revisionCount})
                    </Badge>
                  </div>
                  {sub.writtenResponse && (
                    <p className="mt-1 line-clamp-2 text-xs text-neutral-gray">
                      {sub.writtenResponse}
                    </p>
                  )}
                  {sub.externalUrl && (
                    <p className="mt-1 text-xs text-gold-700 truncate">{sub.externalUrl}</p>
                  )}
                  {sub.mediaAssetId && (
                    <div className="mt-2 flex items-center gap-2">
                      <Badge variant="gold">Private B2 Recording/File</Badge>
                      <span
                        role="button"
                        tabIndex={0}
                        onClick={(e) => {
                          e.stopPropagation();
                          void openSubmittedMedia(sub.mediaAssetId!);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.stopPropagation();
                            void openSubmittedMedia(sub.mediaAssetId!);
                          }
                        }}
                        className="text-xs font-medium text-[#C5A46D] underline"
                      >
                        {loadingMediaId === sub.mediaAssetId ? "Authorizing..." : "Play / Open Submission"}
                      </span>
                    </div>
                  )}
                </button>
              ))}
            </div>
          )}

          {activeMedia && (
            <div className="mt-4 space-y-2">
              <MusicCampusPlayer
                title={activeMedia.title}
                mediaUrl={activeMedia.url}
                mediaKind={activeMedia.mimeType.startsWith("video/") ? "video" : "audio"}
              />
              <Button size="sm" variant="ghost" onClick={() => setActiveMedia(null)}>
                Close Submission Player
              </Button>
            </div>
          )}

          {/* Preserved Submission Revision & Grading History for selected student */}
          {(() => {
            const selSub = submissions.find((s) => s.studentId === selectedStudentId);
            const selRes = results.find((r) => r.studentId === selectedStudentId);
            if (!selSub && !selRes) return null;
            return (
              <div className="mt-4 space-y-3 border-t border-border-gray pt-3 text-xs">
                {selSub && selSub.history.length > 0 && (
                  <div>
                    <p className="font-medium uppercase tracking-wider text-neutral-gray mb-1">
                      Submission Revisions ({selSub.history.length})
                    </p>
                    {selSub.history.map((h) => (
                      <div key={h.revisionNumber} className="flex items-center justify-between py-0.5">
                        <span>
                          Rev #{h.revisionNumber} ({h.submissionType.replace(/_/g, " ")})
                          {h.mediaAssetId ? " · B2 Media" : ""}
                        </span>
                        <span className="text-neutral-gray">{h.submittedAt.slice(0, 16)}</span>
                      </div>
                    ))}
                  </div>
                )}
                {selRes?.gradingHistory && selRes.gradingHistory.length > 0 && (
                  <div>
                    <p className="font-medium uppercase tracking-wider text-neutral-gray mb-1">
                      Grading &amp; Feedback History ({selRes.gradingHistory.length})
                    </p>
                    {selRes.gradingHistory.map((g) => (
                      <div key={g.versionNumber} className="flex items-center justify-between py-0.5">
                        <span>
                          v{g.versionNumber}: {g.percentageScore}% ({g.action}) — {g.publicFeedback || "No feedback"}
                        </span>
                        <span className="text-neutral-gray">{g.evaluatedAt.slice(0, 16)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })()}
        </Card>

        <Card>
          <h4 className="mb-3 font-serif text-base text-charcoal">Evaluate Student</h4>
          <div className="space-y-4">
            <FormField label="Student ID" required>
              <Input
                value={selectedStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                placeholder="Select a submission or enter student ID"
              />
            </FormField>

            {rubric && rubric.criteria.length > 0 ? (
              <div className="space-y-3">
                <p className="text-xs font-medium uppercase tracking-wider text-neutral-gray">
                  Rubric Scoring
                </p>
                {rubric.criteria.map((c, idx) => (
                  <div key={c.id} className="rounded border border-border-gray p-3 space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="font-medium text-charcoal">{c.name}</span>
                      <span className="text-neutral-gray">
                        Max {c.maxPoints} pts ({c.weight}%)
                      </span>
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2">
                      <Input
                        type="number"
                        min={0}
                        max={c.maxPoints}
                        value={rubricScores[idx]?.pointsAwarded ?? 0}
                        onChange={(e) =>
                          setRubricScores((prev) =>
                            prev.map((s, i) =>
                              i === idx ? { ...s, pointsAwarded: Number(e.target.value) } : s
                            )
                          )
                        }
                      />
                      <Select
                        value={rubricScores[idx]?.performanceLevel ?? "proficient"}
                        onChange={(e) =>
                          setRubricScores((prev) =>
                            prev.map((s, i) =>
                              i === idx
                                ? {
                                    ...s,
                                    performanceLevel: e.target
                                      .value as RubricCriterionScore["performanceLevel"],
                                  }
                                : s
                            )
                          )
                        }
                        options={RUBRIC_PERFORMANCE_LEVELS.map((lvl) => ({
                          value: lvl,
                          label: lvl,
                        }))}
                      />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <FormField label={`Numeric Score (0 – ${assessment.maxScore})`} required>
                <Input
                  type="number"
                  min={0}
                  max={assessment.maxScore}
                  value={rawScore}
                  onChange={(e) => setRawScore(e.target.value)}
                />
              </FormField>
            )}

            <FormField label="Constructive Feedback (visible to student & parent when published)">
              <Textarea
                rows={3}
                value={publicFeedback}
                onChange={(e) => setPublicFeedback(e.target.value)}
              />
            </FormField>

            <FormField label="Private Teacher Notes (never exposed to student or parent)">
              <Textarea
                rows={2}
                value={privateTeacherNotes}
                onChange={(e) => setPrivateTeacherNotes(e.target.value)}
              />
            </FormField>

            <div className="flex flex-wrap justify-end gap-2">
              <Button
                variant="outline"
                disabled={submitting}
                onClick={() => submitEvaluation("return_for_revision")}
              >
                Return for Revision
              </Button>
              <Button
                variant="outline"
                disabled={submitting}
                onClick={() => submitEvaluation("save_draft")}
              >
                Save Draft
              </Button>
              <Button disabled={submitting} onClick={() => submitEvaluation("publish")}>
                Publish Grade
              </Button>
            </div>
          </div>
        </Card>
      </div>

      {results.length > 0 && (
        <Card>
          <h4 className="mb-3 font-serif text-base text-charcoal">
            Recorded Evaluations ({results.length})
          </h4>
          <div className="space-y-2">
            {results.map((r) => (
              <div
                key={r.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded border border-border-gray p-3 text-sm"
              >
                <span className="font-medium text-charcoal">Student {r.studentId}</span>
                <span>
                  {r.rawScore}/{r.maxScore} ({r.percentageScore}%) — {r.performanceLabel}
                </span>
                <Badge variant={r.status === "published" ? "success" : "warning"}>
                  {r.status}
                </Badge>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
