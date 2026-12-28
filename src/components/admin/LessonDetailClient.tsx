"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import type { LessonDocument } from "@/lib/db/academic-models";
import {
  Badge,
  Button,
  Card,
  CardHeader,
  CardTitle,
  ErrorState,
  FormField,
  Input,
  LoadingState,
  Select,
  Textarea,
  useNotifications,
} from "@/components/ui";

export function LessonDetailClient({
  lessonId,
  canWrite,
}: {
  lessonId: string;
  canWrite: boolean;
}) {
  const { notify } = useNotifications();
  const [lesson, setLesson] = React.useState<LessonDocument | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [title, setTitle] = React.useState("");
  const [theory, setTheory] = React.useState("");
  const [practice, setPractice] = React.useState("");
  const [homework, setHomework] = React.useState("");
  const [status, setStatus] = React.useState<"draft" | "published" | "archived">(
    "draft"
  );
  const [saving, setSaving] = React.useState(false);

  const loadLesson = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/lessons/${lessonId}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Lesson not found");
      const l: LessonDocument = data.lesson;
      setLesson(l);
      setTitle(l.title);
      setTheory(l.theoreticalExplanation);
      setPractice(l.practicalDemonstration);
      setHomework(l.homeworkAssignment);
      setStatus(l.status);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load lesson");
    } finally {
      setLoading(false);
    }
  }, [lessonId]);

  React.useEffect(() => {
    loadLesson();
  }, [loadLesson]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/lessons/${lessonId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          theoreticalExplanation: theory,
          practicalDemonstration: practice,
          homeworkAssignment: homework,
          status,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Update failed");
      setLesson(data.lesson);
      notify({ tone: "success", title: "Lesson updated" });
    } catch (err) {
      notify({
        tone: "error",
        title: "Update failed",
        message: err instanceof Error ? err.message : "Error",
      });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <Card padding="lg">
        <LoadingState variant="skeleton" label="Loading lesson..." />
      </Card>
    );
  }
  if (error || !lesson) {
    return (
      <ErrorState
        title="Unable to load lesson"
        description={error ?? "Lesson not found."}
        onRetry={loadLesson}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-eyebrow text-gold mb-1">
            {lesson.programId} · {lesson.academicLevelId}
          </p>
          <h1 className="font-display text-3xl font-medium text-charcoal">
            {lesson.title}
          </h1>
          <div className="mt-2 flex gap-2">
            <Badge variant={lesson.status === "published" ? "success" : "gold"}>
              {lesson.status}
            </Badge>
            <Badge variant="default">
              {lesson.suggestedDurationMinutes} minutes
            </Badge>
          </div>
        </div>
        <Link
          href="/admin/lessons"
          className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-charcoal hover:text-gold"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Lesson Library</span>
        </Link>
      </div>

      <Card padding="lg">
        <CardHeader>
          <CardTitle>Lesson Content &amp; Delivery Plan</CardTitle>
        </CardHeader>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <FormField label="Lesson Title" htmlFor="ld-title">
                <Input
                  id="ld-title"
                  disabled={!canWrite}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </FormField>
            </div>
            <FormField label="Status" htmlFor="ld-st">
              <Select
                id="ld-st"
                disabled={!canWrite}
                value={status}
                onChange={(e) =>
                  setStatus(e.target.value as "draft" | "published" | "archived")
                }
                options={[
                  { value: "draft", label: "Draft" },
                  { value: "published", label: "Published (Visible to Teachers)" },
                  { value: "archived", label: "Archived" },
                ]}
              />
            </FormField>
          </div>

          <FormField label="Theoretical Explanation" htmlFor="ld-th">
            <Textarea
              id="ld-th"
              rows={3}
              disabled={!canWrite}
              value={theory}
              onChange={(e) => setTheory(e.target.value)}
            />
          </FormField>
          <FormField label="Practical Demonstration" htmlFor="ld-pr">
            <Textarea
              id="ld-pr"
              rows={3}
              disabled={!canWrite}
              value={practice}
              onChange={(e) => setPractice(e.target.value)}
            />
          </FormField>
          <FormField label="Homework / Practice Assignment" htmlFor="ld-hw">
            <Textarea
              id="ld-hw"
              rows={3}
              disabled={!canWrite}
              value={homework}
              onChange={(e) => setHomework(e.target.value)}
            />
          </FormField>

          {canWrite && (
            <Button type="submit" variant="primary" size="md" isLoading={saving}>
              Save Lesson
            </Button>
          )}
        </form>
      </Card>
    </div>
  );
}
