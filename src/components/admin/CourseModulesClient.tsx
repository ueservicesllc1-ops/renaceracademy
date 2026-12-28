"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import {
  COURSE_LESSON_TYPES,
  type CourseLessonDocument,
  type CourseModuleDocument,
} from "@/lib/db/lms-models";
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

export function CourseModulesClient({
  courseId,
  canWrite,
}: {
  courseId: string;
  canWrite: boolean;
}) {
  const { notify } = useNotifications();
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [modules, setModules] = React.useState<CourseModuleDocument[]>([]);
  const [lessons, setLessons] = React.useState<CourseLessonDocument[]>([]);

  // Module form state
  const [modTitle, setModTitle] = React.useState("");
  const [modOrder, setModOrder] = React.useState("1");
  const [modStatus, setModStatus] = React.useState("published");

  // Lesson form state
  const [lessonModuleId, setLessonModuleId] = React.useState("");
  const [lessonTitle, setLessonTitle] = React.useState("");
  const [lessonType, setLessonType] = React.useState("video");
  const [academicLessonId, setAcademicLessonId] = React.useState("");
  const [linkedAssessmentId, setLinkedAssessmentId] = React.useState("");
  const [videoStorageKey, setVideoStorageKey] = React.useState("");
  const [textContent, setTextContent] = React.useState("");
  const [lessonOrder, setLessonOrder] = React.useState("1");
  const [requiredForCompletion, setRequiredForCompletion] = React.useState("true");

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/courses/${courseId}/modules`);
      if (!res.ok) throw new Error("Failed to load modules");
      const data = await res.json();
      const mods = (data.modules ?? []) as CourseModuleDocument[];
      setModules(mods);
      setLessons(data.lessons ?? []);
      setModOrder(String(mods.length + 1));
      if (!lessonModuleId && mods[0]) setLessonModuleId(mods[0].id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load modules");
    } finally {
      setLoading(false);
    }
  }, [courseId, lessonModuleId]);

  React.useEffect(() => {
    void load();
  }, [load]);

  const createModule = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch(`/api/admin/courses/${courseId}/modules`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entity: "module",
          title: modTitle,
          order: Number(modOrder),
          status: modStatus,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to create module");
      notify({
        title: "Module added",
        message: `"${data.module.title}" added to course.`,
        tone: "success",
      });
      setModTitle("");
      await load();
    } catch (err) {
      notify({
        title: "Error",
        message: err instanceof Error ? err.message : "Could not add module",
        tone: "error",
      });
    }
  };

  const createLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch(`/api/admin/courses/${courseId}/modules`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entity: "lesson",
          moduleId: lessonModuleId,
          academicLessonId: academicLessonId.trim() || null,
          linkedAssessmentId: linkedAssessmentId.trim() || null,
          title: lessonTitle,
          lessonType,
          videoStorageKey: videoStorageKey.trim() || null,
          textContent,
          order: Number(lessonOrder),
          requiredForCompletion: requiredForCompletion === "true",
          status: "published",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to add lesson");
      notify({
        title: "Lesson added",
        message: `"${data.lesson.title}" added to module.`,
        tone: "success",
      });
      setLessonTitle("");
      setTextContent("");
      setVideoStorageKey("");
      await load();
    } catch (err) {
      notify({
        title: "Error",
        message: err instanceof Error ? err.message : "Could not add lesson",
        tone: "error",
      });
    }
  };

  if (loading) return <LoadingState label="Loading course structure..." />;
  if (error) return <ErrorState title="Could not load modules" description={error} onRetry={load} />;

  return (
    <div className="space-y-6">
      <Link
        href={`/admin/courses/${courseId}`}
        className="inline-flex items-center gap-1.5 text-sm text-neutral-gray hover:text-charcoal"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Course Details
      </Link>

      {canWrite && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <h3 className="mb-3 font-serif text-lg text-charcoal">Add Course Module</h3>
            <form onSubmit={createModule} className="space-y-3">
              <FormField label="Module Title" required>
                <Input
                  value={modTitle}
                  onChange={(e) => setModTitle(e.target.value)}
                  placeholder="e.g., Module 1: Posture & Hand Independence"
                  required
                />
              </FormField>
              <div className="grid gap-3 grid-cols-2">
                <FormField label="Order" required>
                  <Input
                    type="number"
                    min={1}
                    value={modOrder}
                    onChange={(e) => setModOrder(e.target.value)}
                    required
                  />
                </FormField>
                <FormField label="Status" required>
                  <Select
                    value={modStatus}
                    onChange={(e) => setModStatus(e.target.value)}
                    options={[
                      { value: "draft", label: "Draft" },
                      { value: "published", label: "Published" },
                    ]}
                  />
                </FormField>
              </div>
              <Button type="submit" size="sm">
                Add Module
              </Button>
            </form>
          </Card>

          <Card>
            <h3 className="mb-3 font-serif text-lg text-charcoal">Add Course Lesson</h3>
            <form onSubmit={createLesson} className="space-y-3">
              <FormField label="Module" required>
                <Select
                  value={lessonModuleId}
                  onChange={(e) => setLessonModuleId(e.target.value)}
                  options={modules.map((m) => ({
                    value: m.id,
                    label: `${m.order}. ${m.title}`,
                  }))}
                />
              </FormField>
              <FormField label="Lesson Title" required>
                <Input
                  value={lessonTitle}
                  onChange={(e) => setLessonTitle(e.target.value)}
                  required
                />
              </FormField>
              <div className="grid gap-3 grid-cols-2">
                <FormField label="Lesson Type" required>
                  <Select
                    value={lessonType}
                    onChange={(e) => setLessonType(e.target.value)}
                    options={COURSE_LESSON_TYPES.map((t) => ({
                      value: t,
                      label: t.replace(/_/g, " "),
                    }))}
                  />
                </FormField>
                <FormField label="Completion Requirement">
                  <Select
                    value={requiredForCompletion}
                    onChange={(e) => setRequiredForCompletion(e.target.value)}
                    options={[
                      { value: "true", label: "Required" },
                      { value: "false", label: "Optional" },
                    ]}
                  />
                </FormField>
              </div>
              <div className="grid gap-3 grid-cols-2">
                <FormField label="Existing Academic Lesson ID (optional)">
                  <Input
                    value={academicLessonId}
                    onChange={(e) => setAcademicLessonId(e.target.value)}
                    placeholder="Reuse Phase 05 lesson"
                  />
                </FormField>
                <FormField label="Linked Assessment ID (optional)">
                  <Input
                    value={linkedAssessmentId}
                    onChange={(e) => setLinkedAssessmentId(e.target.value)}
                    placeholder="Reuse Phase 07 assessment"
                  />
                </FormField>
              </div>
              <div className="grid gap-3 grid-cols-2">
                <FormField label="Private B2 Video Key (optional)">
                  <Input
                    value={videoStorageKey}
                    onChange={(e) => setVideoStorageKey(e.target.value)}
                    placeholder="academic/piano/..."
                  />
                </FormField>
                <FormField label="Order" required>
                  <Input
                    type="number"
                    min={1}
                    value={lessonOrder}
                    onChange={(e) => setLessonOrder(e.target.value)}
                    required
                  />
                </FormField>
              </div>
              <FormField label="Lesson Notes / Text Content">
                <Textarea
                  rows={2}
                  value={textContent}
                  onChange={(e) => setTextContent(e.target.value)}
                />
              </FormField>
              <Button type="submit" size="sm" disabled={modules.length === 0}>
                Add Lesson
              </Button>
            </form>
          </Card>
        </div>
      )}

      <Card>
        <h3 className="mb-4 font-serif text-lg text-charcoal">
          Course Curriculum Structure
        </h3>
        {modules.length === 0 ? (
          <EmptyState
            title="No modules created yet"
            description="Add your first module above to organize digital lessons."
          />
        ) : (
          <div className="space-y-4">
            {modules.map((m) => {
              const modLessons = lessons
                .filter((l) => l.moduleId === m.id)
                .sort((a, b) => a.order - b.order);
              return (
                <div key={m.id} className="rounded border border-border-gray p-4">
                  <div className="flex items-center justify-between">
                    <h4 className="font-medium text-charcoal">
                      Module {m.order}: {m.title}
                    </h4>
                    <Badge variant={m.status === "published" ? "success" : "default"}>
                      {m.status}
                    </Badge>
                  </div>
                  {modLessons.length === 0 ? (
                    <p className="mt-2 text-xs text-neutral-gray">No lessons in this module yet.</p>
                  ) : (
                    <ul className="mt-3 space-y-2">
                      {modLessons.map((l) => (
                        <li
                          key={l.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded bg-warm-ivory/60 px-3 py-2 text-sm"
                        >
                          <span>
                            {l.order}. {l.title}{" "}
                            <span className="text-xs text-neutral-gray">
                              ({l.lessonType.replace(/_/g, " ")})
                            </span>
                          </span>
                          <div className="flex gap-2">
                            <Badge variant={l.requiredForCompletion ? "gold" : "default"}>
                              {l.requiredForCompletion ? "Required" : "Optional"}
                            </Badge>
                            {l.linkedAssessmentId && (
                              <Badge variant="default">Assessment Linked</Badge>
                            )}
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
