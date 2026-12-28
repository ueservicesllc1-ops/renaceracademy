"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { createTeacherSchema } from "@/lib/db/models";
import {
  Alert,
  Button,
  Card,
  Checkbox,
  FormField,
  Input,
  Select,
  Textarea,
  useNotifications,
} from "@/components/ui";

const PROGRAM_OPTIONS = [
  { id: "piano", label: "Piano and Keyboard" },
  { id: "guitar", label: "Acoustic and Electric Guitar" },
  { id: "bass", label: "Electric Bass" },
  { id: "drums", label: "Drums and Percussion" },
  { id: "singing", label: "Singing and Vocal Training" },
  { id: "music-production", label: "Music Production" },
];

export function TeacherCreateForm() {
  const router = useRouter();
  const { notify } = useNotifications();

  const [firstName, setFirstName] = React.useState("");
  const [lastName, setLastName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [biography, setBiography] = React.useState("");
  const [specialtiesText, setSpecialtiesText] = React.useState("");
  const [assignedProgramIds, setAssignedProgramIds] = React.useState<string[]>([
    "piano",
  ]);
  const [languages, setLanguages] = React.useState<Array<"es" | "en">>(["es"]);
  const [modality, setModality] = React.useState("hybrid");
  const [notes, setNotes] = React.useState("");
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [serverError, setServerError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const [createdResult, setCreatedResult] = React.useState<{
    id: string;
    inviteLink: string | null;
  } | null>(null);

  const toggleProgram = (id: string) => {
    setAssignedProgramIds((prev) =>
      prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]
    );
  };

  const toggleLanguage = (lang: "es" | "en") => {
    setLanguages((prev) =>
      prev.includes(lang) ? prev.filter((l) => l !== lang) : [...prev, lang]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);

    const specialties = specialtiesText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const parsed = createTeacherSchema.safeParse({
      firstName,
      lastName,
      email,
      phone: phone || null,
      biography,
      specialties,
      assignedProgramIds,
      languages,
      modality,
      notes,
    });

    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        next[String(issue.path[0] ?? "form")] = issue.message;
      }
      setErrors(next);
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/teachers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to register teacher");

      notify({
        tone: "success",
        title: "Teacher registered",
        message: "Teacher role assigned authoritatively on the server.",
      });

      if (data.inviteLink) {
        setCreatedResult({ id: data.teacher.id, inviteLink: data.inviteLink });
      } else {
        router.push(`/admin/teachers/${data.teacher.id}`);
        router.refresh();
      }
    } catch (err) {
      setServerError(err instanceof Error ? err.message : "Registration failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-eyebrow text-gold mb-1">Teacher Management</p>
          <h1 className="font-display text-3xl font-medium text-charcoal">
            Register New Teacher
          </h1>
        </div>
        <Link
          href="/admin/teachers"
          className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-charcoal hover:text-gold"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Directory</span>
        </Link>
      </div>

      {createdResult ? (
        <Card padding="lg" className="space-y-4">
          <Alert variant="success" title="Teacher Account Provisioned">
            The teacher role and custom claims were assigned securely on the server.
          </Alert>
          {createdResult.inviteLink && (
            <FormField label="Secure Password Setup Link">
              <Input readOnly value={createdResult.inviteLink} />
            </FormField>
          )}
          <Link
            href={`/admin/teachers/${createdResult.id}`}
            className="inline-flex h-10 items-center justify-center rounded-[2px] bg-charcoal px-5 text-xs font-semibold uppercase tracking-[0.12em] text-white"
          >
            Open Teacher Profile
          </Link>
        </Card>
      ) : (
        <Card padding="lg">
          {serverError && (
            <Alert variant="error" className="mb-5">
              {serverError}
            </Alert>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-5">
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <FormField label="First Name" htmlFor="tc-first" required error={errors.firstName}>
                <Input
                  id="tc-first"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  hasError={Boolean(errors.firstName)}
                />
              </FormField>
              <FormField label="Last Name" htmlFor="tc-last" required error={errors.lastName}>
                <Input
                  id="tc-last"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  hasError={Boolean(errors.lastName)}
                />
              </FormField>
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <FormField label="Email" htmlFor="tc-email" required error={errors.email}>
                <Input
                  id="tc-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  hasError={Boolean(errors.email)}
                />
              </FormField>
              <FormField label="Phone" htmlFor="tc-phone">
                <Input
                  id="tc-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </FormField>
            </div>

            <FormField
              label="Authorized Academic Programs"
              required
              error={errors.assignedProgramIds}
            >
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 pt-1">
                {PROGRAM_OPTIONS.map((opt) => (
                  <Checkbox
                    key={opt.id}
                    label={opt.label}
                    checked={assignedProgramIds.includes(opt.id)}
                    onChange={() => toggleProgram(opt.id)}
                  />
                ))}
              </div>
            </FormField>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <FormField label="Teaching Languages" required error={errors.languages}>
                <div className="flex gap-5 pt-2">
                  <Checkbox
                    label="Español"
                    checked={languages.includes("es")}
                    onChange={() => toggleLanguage("es")}
                  />
                  <Checkbox
                    label="English"
                    checked={languages.includes("en")}
                    onChange={() => toggleLanguage("en")}
                  />
                </div>
              </FormField>
              <FormField label="Teaching Modality" htmlFor="tc-mod">
                <Select
                  id="tc-mod"
                  value={modality}
                  onChange={(e) => setModality(e.target.value)}
                  options={[
                    { value: "in_person", label: "In-Person" },
                    { value: "online", label: "Online" },
                    { value: "hybrid", label: "Hybrid" },
                  ]}
                />
              </FormField>
            </div>

            <FormField
              label="Areas of Musical Specialization"
              htmlFor="tc-spec"
              hint="Comma-separated (e.g., Classical Piano, Contemporary Harmony)"
            >
              <Input
                id="tc-spec"
                value={specialtiesText}
                onChange={(e) => setSpecialtiesText(e.target.value)}
              />
            </FormField>

            <FormField label="Professional Biography" htmlFor="tc-bio">
              <Textarea
                id="tc-bio"
                rows={3}
                value={biography}
                onChange={(e) => setBiography(e.target.value)}
              />
            </FormField>

            <FormField label="Internal Administrative Notes" htmlFor="tc-notes">
              <Textarea
                id="tc-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </FormField>

            <div className="flex items-center gap-3 pt-2">
              <Button type="submit" variant="primary" size="lg" isLoading={submitting}>
                Register Teacher
              </Button>
              <Link
                href="/admin/teachers"
                className="inline-flex h-12 items-center justify-center rounded-[2px] border border-border-gray bg-ivory px-6 text-xs font-semibold uppercase tracking-[0.12em] text-charcoal"
              >
                Cancel
              </Link>
            </div>
          </form>
        </Card>
      )}
    </div>
  );
}
