"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, Plus, Trash2 } from "lucide-react";
import type {
  AssessmentDocument,
  AssessmentResultDocument,
  AssessmentRubricDocument,
  AssessmentSubmissionDocument,
  RubricCriterion,
} from "@/lib/db/assessment-models";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  FormField,
  Input,
  LoadingState,
  Tabs,
  useNotifications,
} from "@/components/ui";

export function AssessmentDetailClient({
  assessmentId,
  canWrite,
}: {
  assessmentId: string;
  canWrite: boolean;
}) {
  const { notify } = useNotifications();
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [assessment, setAssessment] = React.useState<AssessmentDocument | null>(null);
  const [criteria, setCriteria] = React.useState<RubricCriterion[]>([]);
  const [submissions, setSubmissions] = React.useState<AssessmentSubmissionDocument[]>([]);
  const [results, setResults] = React.useState<AssessmentResultDocument[]>([]);
  const [savingRubric, setSavingRubric] = React.useState(false);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/assessments/${assessmentId}`);
      if (!res.ok) throw new Error("Failed to load assessment");
      const data = await res.json();
      setAssessment(data.assessment);
      const rubric = data.rubric as AssessmentRubricDocument | null;
      setCriteria(rubric?.criteria ?? []);
      setSubmissions(data.submissions ?? []);
      setResults(data.results ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load assessment");
    } finally {
      setLoading(false);
    }
  }, [assessmentId]);

  React.useEffect(() => {
    void load();
  }, [load]);

  const addCriterion = () => {
    setCriteria((prev) => [
      ...prev,
      {
        id: `crit_${Date.now()}`,
        name: "",
        description: "",
        maxPoints: 25,
        weight: 25,
        performanceLevels: {
          beginning: "Beginning",
          developing: "Developing",
          competent: "Competent",
          proficient: "Proficient",
          excellent: "Excellent",
        },
        evaluationGuidance: "",
      },
    ]);
  };

  const updateCriterion = (index: number, patch: Partial<RubricCriterion>) => {
    setCriteria((prev) => prev.map((c, i) => (i === index ? { ...c, ...patch } : c)));
  };

  const removeCriterion = (index: number) => {
    setCriteria((prev) => prev.filter((_, i) => i !== index));
  };

  const totalWeight = criteria.reduce((sum, c) => sum + Number(c.weight || 0), 0);

  const saveRubric = async () => {
    setSavingRubric(true);
    try {
      const res = await fetch(`/api/admin/assessments/${assessmentId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ criteria }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to save rubric");
      notify({
        title: "Rubric saved",
        message: "Evaluation criteria and weights were validated and stored.",
        tone: "success",
      });
      await load();
    } catch (e) {
      notify({
        title: "Rubric validation error",
        message: e instanceof Error ? e.message : "Could not save rubric",
        tone: "error",
      });
    } finally {
      setSavingRubric(false);
    }
  };

  if (loading) return <LoadingState label="Loading assessment details..." />;
  if (error || !assessment) {
    return (
      <ErrorState
        title="Assessment unavailable"
        description={error ?? "Assessment not found"}
        onRetry={load}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <Link
          href="/admin/assessments"
          className="inline-flex items-center gap-1.5 text-sm text-neutral-gray hover:text-charcoal"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Assessments
        </Link>
        <Badge variant={assessment.status === "published" || assessment.status === "open" ? "success" : "default"}>
          {assessment.status}
        </Badge>
      </div>

      <Card>
        <div className="grid gap-4 md:grid-cols-4">
          <div>
            <p className="text-xs uppercase tracking-wider text-neutral-gray">Program / Level</p>
            <p className="mt-1 font-medium text-charcoal">
              {assessment.programId} · {assessment.academicLevelId}
            </p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-wider text-neutral-gray">Type</p>
            <p className="mt-1 font-medium text-charcoal">
              {assessment.assessmentType.replace(/_/g, " ")}
            </p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-wider text-neutral-gray">Scoring</p>
            <p className="mt-1 font-medium text-charcoal">
              Max {assessment.maxScore} · Pass {assessment.passingScore} · Weight {assessment.weight}%
            </p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-wider text-neutral-gray">Date</p>
            <p className="mt-1 font-medium text-charcoal">{assessment.assessmentDate}</p>
          </div>
        </div>
        {assessment.evaluationInstructions && (
          <div className="mt-4 border-t border-border-gray pt-4">
            <p className="text-xs uppercase tracking-wider text-neutral-gray">Instructions</p>
            <p className="mt-1 text-sm text-charcoal whitespace-pre-line">
              {assessment.evaluationInstructions}
            </p>
          </div>
        )}
      </Card>

      <Tabs
        tabs={[
          {
            id: "rubric",
            label: `Evaluation Rubric (${criteria.length})`,
            content: (
              <Card>
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-serif text-lg text-charcoal">Flexible Program Rubric</h3>
                    <p className="text-xs text-neutral-gray">
                      Criterion weights must total 100% (Current total: {totalWeight}%).
                    </p>
                  </div>
                  {canWrite && (
                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" onClick={addCriterion}>
                        <Plus className="mr-1 h-4 w-4" />
                        Add Criterion
                      </Button>
                      <Button size="sm" onClick={saveRubric} disabled={savingRubric || criteria.length === 0}>
                        {savingRubric ? "Saving..." : "Save Rubric"}
                      </Button>
                    </div>
                  )}
                </div>

                {criteria.length === 0 ? (
                  <EmptyState
                    title="No rubric criteria configured"
                    description="Add criteria appropriate to this instrument or specialty (e.g., Technical Execution, Rhythm, Interpretation, Mixing)."
                  />
                ) : (
                  <div className="space-y-4">
                    {criteria.map((c, idx) => (
                      <div key={c.id} className="rounded border border-border-gray p-4 space-y-3">
                        <div className="grid gap-3 md:grid-cols-4">
                          <FormField label="Criterion Name" required>
                            <Input
                              value={c.name}
                              onChange={(e) => updateCriterion(idx, { name: e.target.value })}
                              placeholder="e.g., Rhythm Accuracy"
                              disabled={!canWrite}
                            />
                          </FormField>
                          <FormField label="Max Points" required>
                            <Input
                              type="number"
                              min={1}
                              value={c.maxPoints}
                              onChange={(e) =>
                                updateCriterion(idx, { maxPoints: Number(e.target.value) })
                              }
                              disabled={!canWrite}
                            />
                          </FormField>
                          <FormField label="Weight (%)" required>
                            <Input
                              type="number"
                              min={1}
                              max={100}
                              value={c.weight}
                              onChange={(e) =>
                                updateCriterion(idx, { weight: Number(e.target.value) })
                              }
                              disabled={!canWrite}
                            />
                          </FormField>
                          <div className="flex items-end justify-end">
                            {canWrite && (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => removeCriterion(idx)}
                              >
                                <Trash2 className="mr-1 h-4 w-4" />
                                Remove
                              </Button>
                            )}
                          </div>
                        </div>
                        <FormField label="Evaluation Guidance">
                          <Input
                            value={c.evaluationGuidance}
                            onChange={(e) =>
                              updateCriterion(idx, { evaluationGuidance: e.target.value })
                            }
                            placeholder="What evaluators look for across performance levels..."
                            disabled={!canWrite}
                          />
                        </FormField>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            ),
          },
          {
            id: "submissions",
            label: `Submissions & Results (${submissions.length})`,
            content: (
              <Card>
                {submissions.length === 0 && results.length === 0 ? (
                  <EmptyState
                    title="No student submissions yet"
                    description="Submissions and teacher evaluations will appear here once recorded."
                  />
                ) : (
                  <div className="space-y-3">
                    {results.map((r) => (
                      <div
                        key={r.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded border border-border-gray p-3"
                      >
                        <div>
                          <p className="text-sm font-medium text-charcoal">
                            Student: {r.studentId}
                          </p>
                          <p className="text-xs text-neutral-gray">{r.publicFeedback || "No feedback"}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-charcoal">
                            {r.rawScore}/{r.maxScore} ({r.percentageScore}%) — {r.performanceLabel}
                          </span>
                          <Badge variant={r.status === "published" ? "success" : "warning"}>
                            {r.status}
                          </Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            ),
          },
        ]}
      />
    </div>
  );
}
