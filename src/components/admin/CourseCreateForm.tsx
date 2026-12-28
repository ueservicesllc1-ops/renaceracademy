"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { COURSE_ACCESS_POLICIES } from "@/lib/db/lms-models";
import { MODALITIES, OFFICIAL_ACADEMIC_LEVEL_IDS } from "@/lib/db/models";
import {
  Button,
  Card,
  FormField,
  Input,
  Select,
  Textarea,
  useNotifications,
} from "@/components/ui";

export function CourseCreateForm() {
  const router = useRouter();
  const { notify } = useNotifications();
  const [submitting, setSubmitting] = React.useState(false);

  const [code, setCode] = React.useState("");
  const [titleEs, setTitleEs] = React.useState("");
  const [titleEn, setTitleEn] = React.useState("");
  const [descriptionEs, setDescriptionEs] = React.useState("");
  const [descriptionEn, setDescriptionEn] = React.useState("");
  const [programId, setProgramId] = React.useState("piano");
  const [academicLevelId, setAcademicLevelId] = React.useState<string>("beginner");
  const [curriculumVersionId, setCurriculumVersionId] = React.useState("");
  const [instructorId, setInstructorId] = React.useState("");
  const [language, setLanguage] = React.useState<"es" | "en" | "bilingual">("es");
  const [modality, setModality] = React.useState<string>("online");
  const [estimatedDurationHours, setEstimatedDurationHours] = React.useState("12");
  const [accessPolicy, setAccessPolicy] = React.useState<string>("program_enrolled");
  const [enrollmentRequirements, setEnrollmentRequirements] = React.useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/courses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: code.toUpperCase().trim(),
          titleEs,
          titleEn,
          descriptionEs,
          descriptionEn,
          programId,
          academicLevelId,
          curriculumVersionId: curriculumVersionId.trim() || null,
          instructorId: instructorId.trim() || null,
          language,
          modality,
          estimatedDurationHours: Number(estimatedDurationHours),
          accessPolicy,
          enrollmentRequirements,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to create course");

      notify({
        title: "Digital course created",
        message: `"${data.item.title.en}" saved as draft.`,
        tone: "success",
      });
      router.push(`/admin/courses/${data.item.id}`);
    } catch (err) {
      notify({
        title: "Creation failed",
        message: err instanceof Error ? err.message : "Could not save course",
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
          <FormField label="Course Code" required>
            <Input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="e.g., PIA-BEG-101"
              required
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
          <FormField label="Title (Spanish)" required>
            <Input value={titleEs} onChange={(e) => setTitleEs(e.target.value)} required />
          </FormField>
          <FormField label="Title (English)" required>
            <Input value={titleEn} onChange={(e) => setTitleEn(e.target.value)} required />
          </FormField>
          <FormField label="Academic Level" required>
            <Select
              value={academicLevelId}
              onChange={(e) => setAcademicLevelId(e.target.value)}
              options={OFFICIAL_ACADEMIC_LEVEL_IDS.map((l) => ({ value: l, label: l }))}
            />
          </FormField>
          <FormField label="Access Policy" required>
            <Select
              value={accessPolicy}
              onChange={(e) => setAccessPolicy(e.target.value)}
              options={COURSE_ACCESS_POLICIES.map((p) => ({
                value: p,
                label: p.replace(/_/g, " "),
              }))}
            />
          </FormField>
          <FormField label="Language" required>
            <Select
              value={language}
              onChange={(e) =>
                setLanguage(e.target.value as "es" | "en" | "bilingual")
              }
              options={[
                { value: "es", label: "Spanish" },
                { value: "en", label: "English" },
                { value: "bilingual", label: "Bilingual (ES/EN)" },
              ]}
            />
          </FormField>
          <FormField label="Teaching Modality" required>
            <Select
              value={modality}
              onChange={(e) => setModality(e.target.value)}
              options={MODALITIES.map((m) => ({ value: m, label: m.replace(/_/g, " ") }))}
            />
          </FormField>
          <FormField label="Curriculum Version ID (optional)">
            <Input
              value={curriculumVersionId}
              onChange={(e) => setCurriculumVersionId(e.target.value)}
              placeholder="Preserves historical curriculum link"
            />
          </FormField>
          <FormField label="Instructor UID (optional)">
            <Input
              value={instructorId}
              onChange={(e) => setInstructorId(e.target.value)}
            />
          </FormField>
          <FormField label="Estimated Duration (hours)" required>
            <Input
              type="number"
              min={1}
              max={500}
              value={estimatedDurationHours}
              onChange={(e) => setEstimatedDurationHours(e.target.value)}
              required
            />
          </FormField>
          <FormField label="Enrollment Requirements">
            <Input
              value={enrollmentRequirements}
              onChange={(e) => setEnrollmentRequirements(e.target.value)}
              placeholder="e.g., Active Beginner Piano enrollment"
            />
          </FormField>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <FormField label="Description (Spanish)">
            <Textarea
              rows={3}
              value={descriptionEs}
              onChange={(e) => setDescriptionEs(e.target.value)}
            />
          </FormField>
          <FormField label="Description (English)">
            <Textarea
              rows={3}
              value={descriptionEn}
              onChange={(e) => setDescriptionEn(e.target.value)}
            />
          </FormField>
        </div>

        <div className="flex justify-end gap-3">
          <Button type="button" variant="outline" onClick={() => router.push("/admin/courses")}>
            Cancel
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? "Creating..." : "Create Digital Course"}
          </Button>
        </div>
      </form>
    </Card>
  );
}
