"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { Alert } from "@/components/ui/Alert";
import { EmptyState } from "@/components/ui/EmptyState";
import { Button } from "@/components/ui/Button";

interface CampusDashboardData {
  courseProgress: Array<{
    courseId: string;
    completionPercentage: number;
    completedRequiredLessonsCount: number;
    totalRequiredLessonsCount: number;
    isCompleted: boolean;
    lastLessonId: string | null;
    lastActivityAt: string;
  }>;
  completedLessonsCount: number;
  pendingLessonsCount: number;
  upcomingAssignments: Array<{
    id: string;
    title: string;
    programId: string;
    assessmentType: string;
    submissionDeadline: string | null;
    assessmentDate: string;
  }>;
  publishedResults: Array<{
    id: string;
    assessmentId: string;
    programId: string;
    percentageScore: number;
    performanceLabel: string;
    passed: boolean;
    publicFeedback: string;
    publishedAt: string;
  }>;
  teacherFeedback: Array<{
    id: string;
    source: "assessment" | "practice_log";
    date: string;
    feedback: string;
    referenceId: string;
  }>;
}

export default function StudentCampusDashboardPage() {
  const [data, setData] = useState<CampusDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/student/campus-dashboard")
      .then((r) => r.json())
      .then((json) => {
        if (json.error) throw new Error(json.error);
        setData(json);
      })
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Failed to load dashboard")
      )
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Renacer Music Campus — Student Dashboard"
        description="Track your digital course progress, completed and pending lessons, upcoming practical assignments, published grades, and teacher feedback."
        actions={
          <div className="flex flex-wrap gap-2">
            <Link href="/student/learning">
              <Button size="sm" variant="gold">
                My Courses
              </Button>
            </Link>
            <Link href="/student/library">
              <Button size="sm" variant="secondary">
                Music Library
              </Button>
            </Link>
          </div>
        }
      />

      {error && (
        <Alert variant="error" title="Error">
          {error}
        </Alert>
      )}

      {loading || !data ? (
        <Card className="p-6 text-sm text-[#777777]">
          Loading your campus learning summary...
        </Card>
      ) : (
        <>
          {/* Summary KPIs */}
          <div className="grid gap-4 md:grid-cols-4">
            <Card className="p-4">
              <p className="text-xs uppercase tracking-wider text-[#777777]">
                Active Courses
              </p>
              <p className="mt-1 text-2xl font-semibold text-[#171717]">
                {data.courseProgress.length}
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-xs uppercase tracking-wider text-[#777777]">
                Completed Lessons
              </p>
              <p className="mt-1 text-2xl font-semibold text-[#171717]">
                {data.completedLessonsCount}
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-xs uppercase tracking-wider text-[#777777]">
                Pending Required Lessons
              </p>
              <p className="mt-1 text-2xl font-semibold text-[#171717]">
                {data.pendingLessonsCount}
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-xs uppercase tracking-wider text-[#777777]">
                Upcoming Assignments
              </p>
              <p className="mt-1 text-2xl font-semibold text-[#171717]">
                {data.upcomingAssignments.length}
              </p>
            </Card>
          </div>

          {/* Course Progress Visualization */}
          <Card className="p-5 space-y-4">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-[#171717]">
              Course Progress
            </h2>
            {data.courseProgress.length === 0 ? (
              <EmptyState
                title="No digital courses started yet"
                description="Visit Virtual Campus or the Course Catalog to begin your enrolled courses."
              />
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {data.courseProgress.map((cp) => (
                  <div
                    key={cp.courseId}
                    className="rounded-sm border border-[#E7E5E0] p-4 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-[#171717]">
                        Course {cp.courseId}
                      </span>
                      <Badge variant={cp.isCompleted ? "success" : "gold"}>
                        {cp.completionPercentage}%
                      </Badge>
                    </div>
                    <ProgressBar value={cp.completionPercentage} />
                    <div className="flex items-center justify-between text-xs text-[#777777]">
                      <span>
                        {cp.completedRequiredLessonsCount} /{" "}
                        {cp.totalRequiredLessonsCount} required lessons
                      </span>
                      <Link
                        href="/student/learning"
                        className="font-medium text-[#C5A46D] hover:underline"
                      >
                        Continue &rarr;
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Upcoming Assignments & Published Results */}
          <div className="grid gap-4 md:grid-cols-2">
            <Card className="p-5 space-y-3">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-[#171717]">
                Upcoming Assignments &amp; Practical Evaluations
              </h2>
              {data.upcomingAssignments.length === 0 ? (
                <p className="text-sm text-[#777777]">
                  No open assignments right now.
                </p>
              ) : (
                <div className="divide-y divide-[#E7E5E0] text-sm">
                  {data.upcomingAssignments.map((a) => (
                    <div
                      key={a.id}
                      className="flex items-center justify-between gap-2 py-2.5"
                    >
                      <div>
                        <p className="font-medium text-[#171717]">{a.title}</p>
                        <p className="text-xs text-[#777777]">
                          {a.assessmentType.replace(/_/g, " ")} &bull; Due:{" "}
                          {a.submissionDeadline ?? a.assessmentDate}
                        </p>
                      </div>
                      <Link
                        href={`/student/assessments/${a.id}`}
                        className="text-xs font-medium text-[#C5A46D] hover:underline"
                      >
                        Open &rarr;
                      </Link>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card className="p-5 space-y-3">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-[#171717]">
                Published Assessment Results
              </h2>
              {data.publishedResults.length === 0 ? (
                <p className="text-sm text-[#777777]">
                  No published assessment results yet.
                </p>
              ) : (
                <div className="divide-y divide-[#E7E5E0] text-sm">
                  {data.publishedResults.map((r) => (
                    <div
                      key={r.id}
                      className="flex items-center justify-between gap-2 py-2.5"
                    >
                      <div>
                        <p className="font-medium text-[#171717]">
                          Assessment {r.assessmentId}
                        </p>
                        <p className="text-xs text-[#777777]">
                          {r.performanceLabel} &bull; {r.publishedAt.slice(0, 10)}
                        </p>
                      </div>
                      <Badge variant={r.passed ? "success" : "warning"}>
                        {r.percentageScore}%
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>

          {/* Teacher Feedback */}
          <Card className="p-5 space-y-3">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-[#171717]">
              Recent Teacher Feedback
            </h2>
            {data.teacherFeedback.length === 0 ? (
              <p className="text-sm text-[#777777]">
                Constructive feedback from your teachers on assignments and practice logs will appear here.
              </p>
            ) : (
              <div className="divide-y divide-[#E7E5E0] text-sm">
                {data.teacherFeedback.map((fb) => (
                  <div key={fb.id} className="py-2.5 space-y-1">
                    <div className="flex items-center justify-between text-xs text-[#777777]">
                      <span className="uppercase">{fb.source.replace(/_/g, " ")}</span>
                      <span>{fb.date}</span>
                    </div>
                    <p className="text-[#171717]">{fb.feedback}</p>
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
