"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Alert } from "@/components/ui/Alert";
import { CampusMediaUploadWidget } from "@/components/lms/CampusMediaUploadWidget";
import type {
  CourseQuizDocument,
  CourseUnitDocument,
  QuizAttemptDocument,
} from "@/lib/db/campus-models";

export default function TeacherCourseManagePage() {
  const params = useParams<{ id: string }>();
  const courseId = params?.id ?? "";

  const [units, setUnits] = useState<CourseUnitDocument[]>([]);
  const [quizzes, setQuizzes] = useState<CourseQuizDocument[]>([]);
  const [attempts, setAttempts] = useState<QuizAttemptDocument[]>([]);
  const [moduleId, setModuleId] = useState("module_1");
  const [unitTitle, setUnitTitle] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!courseId) return;
    setError(null);
    try {
      const [uRes, qRes] = await Promise.all([
        fetch(`/api/campus/courses/${courseId}/units`),
        fetch(`/api/campus/courses/${courseId}/quizzes`),
      ]);
      const uJson = await uRes.json();
      const qJson = await qRes.json();
      if (!uRes.ok) throw new Error(uJson.error ?? "Failed to load units");
      if (!qRes.ok) throw new Error(qJson.error ?? "Failed to load quizzes");
      setUnits(uJson.items ?? []);
      setQuizzes(qJson.quizzes ?? []);
      setAttempts(qJson.attempts ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load course studio");
    }
  }, [courseId]);

  useEffect(() => {
    load();
  }, [load]);

  async function addUnit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/campus/courses/${courseId}/units`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          moduleId,
          title: unitTitle,
          order: units.length + 1,
          status: "draft",
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Could not create unit");
      setUnitTitle("");
      setNotice("Draft course unit saved.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Teacher Course Studio — ${courseId}`}
        description="Author draft course units, upload private lesson media and backing tracks, and review student quiz attempts."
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

      {/* Upload Course Media / Backing Track */}
      <CampusMediaUploadWidget
        scope="backing_track"
        ownerId={courseId}
        programId="piano"
        label="Upload Course Lesson Video, Audio, or Backing Track (Private B2)"
        onUploaded={() => setNotice("Course media uploaded and verified in Backblaze B2.")}
      />

      {/* Units Authoring */}
      <Card className="p-5 space-y-4">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-[#171717]">
          Course Units
        </h2>
        <form onSubmit={addUnit} className="grid gap-3 md:grid-cols-3 items-end">
          <Input
            required
            placeholder="Module ID"
            value={moduleId}
            onChange={(e) => setModuleId(e.target.value)}
          />
          <Input
            required
            placeholder="Unit title (e.g., Unit 1: Hand Independence)"
            value={unitTitle}
            onChange={(e) => setUnitTitle(e.target.value)}
          />
          <Button type="submit" size="sm" variant="gold">
            Add Draft Unit
          </Button>
        </form>
        <div className="divide-y divide-[#E7E5E0] text-sm">
          {units.map((u) => (
            <div key={u.id} className="flex items-center justify-between py-2">
              <span>
                #{u.order} {u.title} (Module {u.moduleId})
              </span>
              <Badge variant={u.status === "published" ? "success" : "default"}>
                {u.status}
              </Badge>
            </div>
          ))}
        </div>
      </Card>

      {/* Quizzes & Student Attempts */}
      <Card className="p-5 space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-[#171717]">
          Course Quizzes ({quizzes.length}) &amp; Student Attempts ({attempts.length})
        </h2>
        {attempts.length === 0 ? (
          <p className="text-sm text-[#777777]">No student quiz attempts recorded yet.</p>
        ) : (
          <div className="divide-y divide-[#E7E5E0] text-sm">
            {attempts.map((a) => (
              <div key={a.id} className="flex items-center justify-between py-2">
                <span>
                  Student {a.studentId} &bull; Quiz {a.quizId} &bull; Attempt #{a.attemptNumber}
                </span>
                <Badge variant={a.passed ? "success" : "warning"}>
                  {a.percentageScore}% ({a.status})
                </Badge>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
