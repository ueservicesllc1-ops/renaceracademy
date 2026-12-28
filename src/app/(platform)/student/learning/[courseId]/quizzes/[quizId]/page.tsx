"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Alert } from "@/components/ui/Alert";
import type { SanitizedQuizForStudent } from "@/lib/lms/campus-engine";
import type { QuizAttemptDocument } from "@/lib/db/campus-models";

export default function StudentQuizPlayerPage() {
  const params = useParams<{ courseId: string; quizId: string }>();
  const quizId = params?.quizId ?? "";

  const [quiz, setQuiz] = useState<SanitizedQuizForStudent | null>(null);
  const [attempts, setAttempts] = useState<QuizAttemptDocument[]>([]);
  const [answers, setAnswers] = useState<
    Record<string, { selectedOptionIndex: number | null; textAnswer: string }>
  >({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resultMsg, setResultMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!quizId) return;
    try {
      const res = await fetch(`/api/student/quizzes/${quizId}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Failed to load quiz");
      setQuiz(json.quiz);
      setAttempts(json.attempts ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load");
    }
  }, [quizId]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!quiz) return;
    setSubmitting(true);
    setError(null);
    setResultMsg(null);
    try {
      const payload = quiz.questions.map((q) => ({
        questionId: q.id,
        selectedOptionIndex: answers[q.id]?.selectedOptionIndex ?? null,
        textAnswer: answers[q.id]?.textAnswer ?? "",
      }));
      const res = await fetch(`/api/student/quizzes/${quizId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers: payload }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Submission failed");
      const att: QuizAttemptDocument = json.attempt;
      setResultMsg(
        att.requiresManualGrading
          ? `Attempt #${att.attemptNumber} submitted. Objective score: ${att.autoGradedPoints}/${att.totalPoints}. Written answers awaiting teacher grading.`
          : `Attempt #${att.attemptNumber} graded: ${att.percentageScore}% (${att.passed ? "Passed" : "Not Passed"}).`
      );
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Submit failed");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={quiz?.title ?? "Campus Quiz / Examination"}
        description={
          quiz
            ? `${quiz.description} • Passing: ${quiz.passingPercentage}% • Attempts used: ${attempts.length}/${quiz.maxAttempts}`
            : "Loading assessment..."
        }
      />

      {error && (
        <Alert variant="error" title="Error">
          {error}
        </Alert>
      )}
      {resultMsg && (
        <Alert variant="success" title="Attempt Recorded">
          {resultMsg}
        </Alert>
      )}

      {quiz && (
        <form onSubmit={handleSubmit} className="space-y-4">
          {quiz.questions.map((q, idx) => (
            <Card key={q.id} className="p-5 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-[#171717]">
                  {idx + 1}. {q.prompt}
                </p>
                <Badge variant="default">{q.points} pts</Badge>
              </div>

              {q.questionType === "short_answer" ? (
                <textarea
                  rows={3}
                  className="w-full rounded-sm border border-[#E7E5E0] p-2 text-sm text-[#171717]"
                  placeholder="Write your musical analysis or response..."
                  value={answers[q.id]?.textAnswer ?? ""}
                  onChange={(e) =>
                    setAnswers((prev) => ({
                      ...prev,
                      [q.id]: {
                        selectedOptionIndex: null,
                        textAnswer: e.target.value,
                      },
                    }))
                  }
                />
              ) : (
                <div className="space-y-2">
                  {q.options.map((opt, optIdx) => (
                    <label
                      key={`${q.id}-${optIdx}`}
                      className="flex items-center gap-2 text-sm text-[#171717]"
                    >
                      <input
                        type="radio"
                        name={q.id}
                        checked={answers[q.id]?.selectedOptionIndex === optIdx}
                        onChange={() =>
                          setAnswers((prev) => ({
                            ...prev,
                            [q.id]: {
                              selectedOptionIndex: optIdx,
                              textAnswer: "",
                            },
                          }))
                        }
                      />
                      <span>{opt}</span>
                    </label>
                  ))}
                </div>
              )}
            </Card>
          ))}

          <div className="flex justify-end">
            <Button
              type="submit"
              variant="gold"
              disabled={submitting || attempts.length >= quiz.maxAttempts}
            >
              {submitting ? "Submitting..." : "Submit Quiz Attempt"}
            </Button>
          </div>
        </form>
      )}

      {attempts.length > 0 && (
        <Card className="p-5 space-y-2">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-[#171717]">
            Previous Attempts
          </h2>
          <div className="divide-y divide-[#E7E5E0] text-sm">
            {attempts.map((a) => (
              <div key={a.id} className="flex items-center justify-between py-2">
                <span>
                  Attempt #{a.attemptNumber} &bull; {a.submittedAt.slice(0, 10)}
                </span>
                <Badge variant={a.passed ? "success" : "warning"}>
                  {a.status === "graded" ? `${a.percentageScore}%` : "Awaiting Grading"}
                </Badge>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
