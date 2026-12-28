"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import type {
  CourseAccessAssignmentDocument,
  CourseAccessRequestDocument,
  CourseLessonDocument,
  CourseModuleDocument,
  DigitalCourseDocument,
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
  useNotifications,
} from "@/components/ui";

export function CourseDetailClient({
  courseId,
  canPublish,
  canManageAccess,
}: {
  courseId: string;
  canPublish: boolean;
  canManageAccess: boolean;
}) {
  const { notify } = useNotifications();
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [course, setCourse] = React.useState<DigitalCourseDocument | null>(null);
  const [modules, setModules] = React.useState<CourseModuleDocument[]>([]);
  const [lessons, setLessons] = React.useState<CourseLessonDocument[]>([]);
  const [assignments, setAssignments] = React.useState<CourseAccessAssignmentDocument[]>([]);
  const [requests, setRequests] = React.useState<CourseAccessRequestDocument[]>([]);
  const [studentIdInput, setStudentIdInput] = React.useState("");

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/courses/${courseId}`);
      if (!res.ok) throw new Error("Failed to load course");
      const data = await res.json();
      setCourse(data.course);
      setModules(data.modules ?? []);
      setLessons(data.lessons ?? []);
      setAssignments(data.accessAssignments ?? []);
      setRequests(data.accessRequests ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load course");
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  React.useEffect(() => {
    void load();
  }, [load]);

  const setStatus = async (status: "published" | "archived" | "draft") => {
    try {
      const res = await fetch(`/api/admin/courses/${courseId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Status update failed");
      notify({
        title: `Course ${status}`,
        message: "Publication status updated and recorded in audit logs.",
        tone: "success",
      });
      await load();
    } catch (e) {
      notify({
        title: "Update failed",
        message: e instanceof Error ? e.message : "Permission required",
        tone: "error",
      });
    }
  };

  const grantAccess = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch(`/api/admin/courses/${courseId}/access`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentId: studentIdInput.trim(), status: "active" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to grant access");
      notify({
        title: "Access granted",
        message: `Student ${studentIdInput.trim()} authorized for this course.`,
        tone: "success",
      });
      setStudentIdInput("");
      await load();
    } catch (e) {
      notify({
        title: "Failed",
        message: e instanceof Error ? e.message : "Error",
        tone: "error",
      });
    }
  };

  const decideRequest = async (requestId: string, decision: "approved" | "rejected") => {
    try {
      const res = await fetch(`/api/admin/courses/${courseId}/access`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestId, decision, reviewNotes: `Marked ${decision}` }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Decision failed");
      notify({
        title: `Request ${decision}`,
        message: "Course access request updated.",
        tone: "success",
      });
      await load();
    } catch (e) {
      notify({
        title: "Failed",
        message: e instanceof Error ? e.message : "Error",
        tone: "error",
      });
    }
  };

  if (loading) return <LoadingState label="Loading digital course..." />;
  if (error || !course) {
    return (
      <ErrorState
        title="Course unavailable"
        description={error ?? "Course not found"}
        onRetry={load}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/admin/courses"
          className="inline-flex items-center gap-1.5 text-sm text-neutral-gray hover:text-charcoal"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Courses
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={course.status === "published" ? "success" : "default"}>
            {course.status} (v{course.publishedVersionNumber})
          </Badge>
          <Link href={`/admin/courses/${courseId}/modules`}>
            <Button variant="outline" size="sm">
              Manage Modules & Lessons ({modules.length}/{lessons.length})
            </Button>
          </Link>
          {canPublish && course.status !== "published" && (
            <Button size="sm" onClick={() => setStatus("published")}>
              Publish Course
            </Button>
          )}
          {canPublish && course.status === "published" && (
            <Button variant="outline" size="sm" onClick={() => setStatus("archived")}>
              Archive
            </Button>
          )}
        </div>
      </div>

      <Card>
        <h3 className="font-serif text-xl text-charcoal">
          {course.code} — {course.title.en} / {course.title.es}
        </h3>
        <p className="mt-1 text-sm text-neutral-gray">
          Program: {course.programId} · Level: {course.academicLevelId} · Policy:{" "}
          {course.accessPolicy.replace(/_/g, " ")} · Modality: {course.modality}
        </p>
        {course.curriculumVersionId && (
          <p className="mt-2 text-xs text-neutral-gray">
            Curriculum Version: {course.curriculumVersionId}
          </p>
        )}
      </Card>

      {canManageAccess && (
        <div className="grid gap-6 md:grid-cols-2">
          <Card>
            <h4 className="mb-3 font-serif text-base text-charcoal">
              Explicit Student Course Access ({assignments.length})
            </h4>
            <form onSubmit={grantAccess} className="mb-4 flex gap-2">
              <FormField label="Student UID" className="flex-1">
                <Input
                  value={studentIdInput}
                  onChange={(e) => setStudentIdInput(e.target.value)}
                  placeholder="Enter student UID"
                  required
                />
              </FormField>
              <div className="flex items-end">
                <Button type="submit" size="sm">
                  Grant
                </Button>
              </div>
            </form>
            {assignments.length === 0 ? (
              <EmptyState
                title="No explicit assignments"
                description="Students granted direct access appear here."
              />
            ) : (
              <div className="space-y-2 text-sm">
                {assignments.map((a) => (
                  <div
                    key={a.id}
                    className="flex items-center justify-between rounded border border-border-gray p-2.5"
                  >
                    <span>{a.studentId}</span>
                    <Badge variant={a.status === "active" ? "success" : "default"}>
                      {a.status}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card>
            <h4 className="mb-3 font-serif text-base text-charcoal">
              Course Access Requests ({requests.length})
            </h4>
            {requests.length === 0 ? (
              <EmptyState
                title="No access requests"
                description="Student requests from the course catalog appear here for approval."
              />
            ) : (
              <div className="space-y-2">
                {requests.map((r) => (
                  <div
                    key={r.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded border border-border-gray p-3 text-sm"
                  >
                    <div>
                      <p className="font-medium text-charcoal">{r.studentId}</p>
                      <p className="text-xs text-neutral-gray">{r.reason}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={r.status === "approved" ? "success" : "default"}>
                        {r.status}
                      </Badge>
                      {r.status === "pending" && (
                        <>
                          <Button size="sm" onClick={() => decideRequest(r.id, "approved")}>
                            Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => decideRequest(r.id, "rejected")}
                          >
                            Reject
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
