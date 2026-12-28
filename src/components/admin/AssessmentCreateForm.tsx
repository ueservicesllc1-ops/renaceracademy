"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  ASSESSMENT_STATUSES,
  ASSESSMENT_TYPES,
} from "@/lib/db/assessment-models";
import { OFFICIAL_ACADEMIC_LEVEL_IDS } from "@/lib/db/models";
import {
  Button,
  Card,
  FormField,
  Input,
  Select,
  Textarea,
  useNotifications,
} from "@/components/ui";

export function AssessmentCreateForm() {
  const router = useRouter();
  const { notify } = useNotifications();
  const [submitting, setSubmitting] = React.useState(false);

  const [title, setTitle] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [assessmentType, setAssessmentType] = React.useState<string>("practical_instrument");
  const [programId, setProgramId] = React.useState("piano");
  const [academicLevelId, setAcademicLevelId] = React.useState<string>("beginner");
  const [subjectId, setSubjectId] = React.useState("");
  const [classGroupId, setClassGroupId] = React.useState("");
  const [evaluationInstructions, setEvaluationInstructions] = React.useState("");
  const [maxScore, setMaxScore] = React.useState("100");
  const [passingScore, setPassingScore] = React.useState("70");
  const [weight, setWeight] = React.useState("25");
  const [assessmentDate, setAssessmentDate] = React.useState(
    new Date().toISOString().slice(0, 10)
  );
  const [submissionDeadline, setSubmissionDeadline] = React.useState("");
  const [status, setStatus] = React.useState<string>("draft");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/assessments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          description,
          assessmentType,
          programId,
          academicLevelId,
          subjectId,
          classGroupId: classGroupId.trim() || null,
          evaluationInstructions,
          maxScore: Number(maxScore),
          passingScore: Number(passingScore),
          weight: Number(weight),
          assessmentDate,
          submissionDeadline: submissionDeadline.trim() || null,
          status,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to create assessment");

      notify({
        title: "Assessment created",
        message: `"${data.item.title}" has been saved.`,
        tone: "success",
      });
      router.push(`/admin/assessments/${data.item.id}`);
    } catch (err) {
      notify({
        title: "Creation failed",
        message: err instanceof Error ? err.message : "Could not save assessment",
        tone: "error",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card>
      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="grid gap-4 md:grid-cols-2">
          <FormField label="Assessment Title" required>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Piano Technique & Sight-Reading Jury"
              required
            />
          </FormField>
          <FormField label="Assessment Type" required>
            <Select
              value={assessmentType}
              onChange={(e) => setAssessmentType(e.target.value)}
              options={ASSESSMENT_TYPES.map((t) => ({
                value: t,
                label: t.replace(/_/g, " "),
              }))}
            />
          </FormField>
          <FormField label="Program ID" required>
            <Input
              value={programId}
              onChange={(e) => setProgramId(e.target.value)}
              placeholder="piano, guitar, bass, drums, singing, music_production"
              required
            />
          </FormField>
          <FormField label="Academic Level" required>
            <Select
              value={academicLevelId}
              onChange={(e) => setAcademicLevelId(e.target.value)}
              options={OFFICIAL_ACADEMIC_LEVEL_IDS.map((l) => ({
                value: l,
                label: l.charAt(0).toUpperCase() + l.slice(1),
              }))}
            />
          </FormField>
          <FormField label="Subject ID" required>
            <Input
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              placeholder="Subject document ID"
              required
            />
          </FormField>
          <FormField label="Class Group ID (optional)">
            <Input
              value={classGroupId}
              onChange={(e) => setClassGroupId(e.target.value)}
              placeholder="Leave blank for institutional template"
            />
          </FormField>
          <FormField label="Maximum Score" required>
            <Input
              type="number"
              min={1}
              max={1000}
              value={maxScore}
              onChange={(e) => setMaxScore(e.target.value)}
              required
            />
          </FormField>
          <FormField label="Passing Score" required>
            <Input
              type="number"
              min={0}
              max={1000}
              value={passingScore}
              onChange={(e) => setPassingScore(e.target.value)}
              required
            />
          </FormField>
          <FormField label="Weight (%)" required>
            <Input
              type="number"
              min={0}
              max={100}
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
              required
            />
          </FormField>
          <FormField label="Status" required>
            <Select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              options={ASSESSMENT_STATUSES.map((s) => ({
                value: s,
                label: s.charAt(0).toUpperCase() + s.slice(1),
              }))}
            />
          </FormField>
          <FormField label="Assessment Date" required>
            <Input
              type="date"
              value={assessmentDate}
              onChange={(e) => setAssessmentDate(e.target.value)}
              required
            />
          </FormField>
          <FormField label="Submission Deadline (optional)">
            <Input
              type="date"
              value={submissionDeadline}
              onChange={(e) => setSubmissionDeadline(e.target.value)}
            />
          </FormField>
        </div>

        <FormField label="Description">
          <Textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Overview of assessment scope and learning objectives..."
          />
        </FormField>

        <FormField label="Evaluation Instructions">
          <Textarea
            rows={4}
            value={evaluationInstructions}
            onChange={(e) => setEvaluationInstructions(e.target.value)}
            placeholder="Clear instructions for students and evaluating teachers..."
          />
        </FormField>

        <div className="flex justify-end gap-3">
          <Button type="button" variant="outline" onClick={() => router.push("/admin/assessments")}>
            Cancel
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? "Saving..." : "Create Assessment"}
          </Button>
        </div>
      </form>
    </Card>
  );
}
