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

export function ClassCreateForm() {
  const router = useRouter();
  const { notify } = useNotifications();

  const [code, setCode] = React.useState("");
  const [name, setName] = React.useState("");
  const [programId, setProgramId] = React.useState("piano");
  const [academicLevelId, setAcademicLevelId] = React.useState("beginner");
  const [academicPeriodId, setAcademicPeriodId] = React.useState("");
  const [teacherId, setTeacherId] = React.useState("");
  const [curriculumId, setCurriculumId] = React.useState("");
  const [modality, setModality] = React.useState("in_person");
  const [maxCapacity, setMaxCapacity] = React.useState(8);
  const [status, setStatus] = React.useState("open");
  const [description, setDescription] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const res = await fetch("/api/admin/classes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: code.trim().toUpperCase(),
          name,
          programId,
          academicLevelId,
          academicPeriodId: academicPeriodId.trim(),
          teacherId: teacherId.trim(),
          curriculumId: curriculumId.trim(),
          modality,
          maxCapacity: Number(maxCapacity),
          status,
          administrativeDescription: description,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create class group");
      notify({ tone: "success", title: "Class group created" });
      router.push(`/admin/classes/${data.classGroup.id}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create class");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-eyebrow text-gold mb-1">Class Management</p>
          <h1 className="font-display text-3xl font-medium text-charcoal">
            Create Class Group
          </h1>
        </div>
        <Link
          href="/admin/classes"
          className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-charcoal hover:text-gold"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Classes</span>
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
            <FormField label="Class Code" htmlFor="cg-code" required>
              <Input
                id="cg-code"
                placeholder="CLS-PIANO-BEG-01"
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
            </FormField>
            <FormField label="Class Name" htmlFor="cg-name" required>
              <Input
                id="cg-name"
                placeholder="Piano Beginner — Morning Studio"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
            <FormField label="Academic Program" htmlFor="cg-prog" required>
              <Select
                id="cg-prog"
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
            <FormField label="Academic Level" htmlFor="cg-lvl" required>
              <Select
                id="cg-lvl"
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
            <FormField label="Academic Period ID" htmlFor="cg-per" required>
              <Input
                id="cg-per"
                placeholder="2027-SPRING"
                value={academicPeriodId}
                onChange={(e) => setAcademicPeriodId(e.target.value)}
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <FormField
              label="Assigned Teacher ID (UID)"
              htmlFor="cg-tch"
              required
              hint="Must be an active teacher authorized for the selected program."
            >
              <Input
                id="cg-tch"
                value={teacherId}
                onChange={(e) => setTeacherId(e.target.value)}
              />
            </FormField>
            <FormField
              label="Associated Curriculum ID"
              htmlFor="cg-cur"
              required
              hint="Must match the selected program and academic level."
            >
              <Input
                id="cg-cur"
                value={curriculumId}
                onChange={(e) => setCurriculumId(e.target.value)}
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
            <FormField label="Modality" htmlFor="cg-mod">
              <Select
                id="cg-mod"
                value={modality}
                onChange={(e) => setModality(e.target.value)}
                options={[
                  { value: "in_person", label: "In-Person" },
                  { value: "online", label: "Online" },
                  { value: "hybrid", label: "Hybrid" },
                ]}
              />
            </FormField>
            <FormField label="Maximum Capacity" htmlFor="cg-cap" required>
              <Input
                id="cg-cap"
                type="number"
                min={1}
                max={100}
                value={maxCapacity}
                onChange={(e) => setMaxCapacity(Number(e.target.value))}
              />
            </FormField>
            <FormField label="Initial Status" htmlFor="cg-st">
              <Select
                id="cg-st"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                options={[
                  { value: "draft", label: "Draft" },
                  { value: "open", label: "Open" },
                  { value: "active", label: "Active" },
                ]}
              />
            </FormField>
          </div>

          <FormField label="Administrative Description" htmlFor="cg-desc">
            <Textarea
              id="cg-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </FormField>

          <Button type="submit" variant="primary" size="lg" isLoading={saving}>
            Create Class Group
          </Button>
        </form>
      </Card>
    </div>
  );
}
