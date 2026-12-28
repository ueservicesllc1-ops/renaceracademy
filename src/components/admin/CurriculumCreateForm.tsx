"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import {
  Alert,
  Button,
  Card,
  FormField,
  Input,
  Select,
  Textarea,
  useNotifications,
} from "@/components/ui";

export function CurriculumCreateForm() {
  const router = useRouter();
  const { notify } = useNotifications();

  const [code, setCode] = React.useState("");
  const [title, setTitle] = React.useState("");
  const [programId, setProgramId] = React.useState("piano");
  const [academicLevelId, setAcademicLevelId] = React.useState("beginner");
  const [objectivesText, setObjectivesText] = React.useState("");
  const [competenciesText, setCompetenciesText] = React.useState("");
  const [materialsText, setMaterialsText] = React.useState("");
  const [evaluationCriteria, setEvaluationCriteria] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);

  const splitLines = (text: string) =>
    text
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const res = await fetch("/api/admin/curriculum", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: code.trim().toUpperCase(),
          title,
          programId,
          academicLevelId,
          learningObjectives: splitLines(objectivesText),
          competencies: splitLines(competenciesText),
          requiredMaterials: splitLines(materialsText),
          evaluationCriteria,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create curriculum");
      notify({ tone: "success", title: "Draft curriculum created" });
      router.push(`/admin/curriculum/${data.curriculum.id}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create curriculum");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-eyebrow text-gold mb-1">Curriculum Management</p>
          <h1 className="font-display text-3xl font-medium text-charcoal">
            Create New Curriculum
          </h1>
        </div>
        <Link
          href="/admin/curriculum"
          className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-charcoal hover:text-gold"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Curricula</span>
        </Link>
      </div>

      <Card padding="lg">
        {error && (
          <Alert variant="error" className="mb-5">
            {error}
          </Alert>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <FormField label="Curriculum Code" htmlFor="cu-code" required>
              <Input
                id="cu-code"
                placeholder="CUR-PIANO-BEG"
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
            </FormField>
            <FormField label="Curriculum Title" htmlFor="cu-title" required>
              <Input
                id="cu-title"
                placeholder="Piano & Keyboard — Beginner Curriculum"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <FormField label="Official Program" htmlFor="cu-prog" required>
              <Select
                id="cu-prog"
                value={programId}
                onChange={(e) => setProgramId(e.target.value)}
                options={[
                  { value: "piano", label: "Piano and Keyboard" },
                  { value: "guitar", label: "Acoustic and Electric Guitar" },
                  { value: "bass", label: "Electric Bass" },
                  { value: "drums", label: "Drums and Percussion" },
                  { value: "singing", label: "Singing and Vocal Training" },
                  { value: "music-production", label: "Music Production" },
                ]}
              />
            </FormField>
            <FormField label="Academic Level" htmlFor="cu-lvl" required>
              <Select
                id="cu-lvl"
                value={academicLevelId}
                onChange={(e) => setAcademicLevelId(e.target.value)}
                options={[
                  { value: "initiation", label: "Initiation" },
                  { value: "beginner", label: "Beginner" },
                  { value: "intermediate", label: "Intermediate" },
                  { value: "advanced", label: "Advanced" },
                  { value: "specialization", label: "Specialization" },
                ]}
              />
            </FormField>
          </div>

          <FormField
            label="Learning Objectives"
            htmlFor="cu-obj"
            hint="One objective per line"
          >
            <Textarea
              id="cu-obj"
              rows={3}
              value={objectivesText}
              onChange={(e) => setObjectivesText(e.target.value)}
            />
          </FormField>

          <FormField
            label="Expected Competencies"
            htmlFor="cu-comp"
            hint="One measurable competency per line"
          >
            <Textarea
              id="cu-comp"
              rows={3}
              value={competenciesText}
              onChange={(e) => setCompetenciesText(e.target.value)}
            />
          </FormField>

          <FormField
            label="Required Materials"
            htmlFor="cu-mat"
            hint="One item per line"
          >
            <Textarea
              id="cu-mat"
              rows={2}
              value={materialsText}
              onChange={(e) => setMaterialsText(e.target.value)}
            />
          </FormField>

          <FormField label="Evaluation Criteria" htmlFor="cu-eval">
            <Textarea
              id="cu-eval"
              rows={3}
              value={evaluationCriteria}
              onChange={(e) => setEvaluationCriteria(e.target.value)}
            />
          </FormField>

          <Button type="submit" variant="primary" size="lg" isLoading={saving}>
            Create Draft Curriculum
          </Button>
        </form>
      </Card>
    </div>
  );
}
