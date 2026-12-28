"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { createStudentSchema } from "@/lib/db/models";
import {
  Alert,
  Button,
  Card,
  FormField,
  Input,
  RadioGroup,
  Select,
  Textarea,
  useNotifications,
} from "@/components/ui";

export function StudentCreateForm() {
  const router = useRouter();
  const { notify } = useNotifications();

  const [firstName, setFirstName] = React.useState("");
  const [lastName, setLastName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [dateOfBirth, setDateOfBirth] = React.useState("");
  const [address, setAddress] = React.useState("");
  const [preferredLanguage, setPreferredLanguage] = React.useState<"es" | "en">("es");
  const [programId, setProgramId] = React.useState("piano");
  const [academicLevelId, setAcademicLevelId] = React.useState("initiation");
  const [modality, setModality] = React.useState("in_person");
  const [accountMode, setAccountMode] = React.useState("create_invite");
  const [notes, setNotes] = React.useState("");

  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [serverError, setServerError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const [createdResult, setCreatedResult] = React.useState<{
    id: string;
    inviteLink: string | null;
  } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);

    const parsed = createStudentSchema.safeParse({
      firstName,
      lastName,
      email,
      phone: phone || null,
      dateOfBirth: dateOfBirth || null,
      address: address || null,
      preferredLanguage,
      programId,
      academicLevelId,
      modality,
      notes,
      accountMode,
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
      const res = await fetch("/api/admin/students", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to create student");
      }

      notify({
        tone: "success",
        title: "Student registered",
        message: `${parsed.data.firstName} ${parsed.data.lastName} has been registered.`,
      });

      if (data.inviteLink) {
        setCreatedResult({ id: data.student.id, inviteLink: data.inviteLink });
      } else {
        router.push(`/admin/students/${data.student.id}`);
        router.refresh();
      }
    } catch (err) {
      setServerError(err instanceof Error ? err.message : "Failed to register student");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-eyebrow text-gold mb-1">Student Management</p>
          <h1 className="font-display text-3xl font-medium text-charcoal">
            Register New Student
          </h1>
        </div>
        <Link
          href="/admin/students"
          className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-charcoal hover:text-gold"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Directory</span>
        </Link>
      </div>

      {createdResult ? (
        <Card padding="lg" className="space-y-4">
          <Alert variant="success" title="Student Account Provisioned">
            The student record and Firebase Authentication account were created
            securely without storing any password in Firestore.
          </Alert>
          {createdResult.inviteLink && (
            <FormField
              label="Secure Password Setup / Invitation Link"
              hint="Share this one-time Firebase password reset link with the student or guardian."
            >
              <Input readOnly value={createdResult.inviteLink} />
            </FormField>
          )}
          <div className="flex gap-3">
            <Link
              href={`/admin/students/${createdResult.id}`}
              className="inline-flex h-10 items-center justify-center rounded-[2px] bg-charcoal px-5 text-xs font-semibold uppercase tracking-[0.12em] text-white"
            >
              Open Student Profile
            </Link>
            <Link
              href="/admin/students"
              className="inline-flex h-10 items-center justify-center rounded-[2px] border border-border-gray bg-ivory px-5 text-xs font-semibold uppercase tracking-[0.12em] text-charcoal"
            >
              Return to Directory
            </Link>
          </div>
        </Card>
      ) : (
        <Card padding="lg">
          {serverError && (
            <Alert variant="error" className="mb-5">
              {serverError}
            </Alert>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-5">
            <FormField label="Account Provisioning Mode" required>
              <RadioGroup
                name="accountMode"
                value={accountMode}
                onChange={setAccountMode}
                orientation="horizontal"
                options={[
                  {
                    value: "create_invite",
                    label: "Create Account & Invite Link",
                    description: "Provisions Firebase Auth via Admin SDK and generates a password setup link",
                  },
                  {
                    value: "link_existing",
                    label: "Link Existing Account",
                    description: "Connects to an already registered Firebase Auth email",
                  },
                ]}
              />
            </FormField>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <FormField label="First Name" htmlFor="st-first" required error={errors.firstName}>
                <Input
                  id="st-first"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  hasError={Boolean(errors.firstName)}
                />
              </FormField>
              <FormField label="Last Name" htmlFor="st-last" required error={errors.lastName}>
                <Input
                  id="st-last"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  hasError={Boolean(errors.lastName)}
                />
              </FormField>
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <FormField label="Email" htmlFor="st-email" required error={errors.email}>
                <Input
                  id="st-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  hasError={Boolean(errors.email)}
                />
              </FormField>
              <FormField label="Phone" htmlFor="st-phone">
                <Input
                  id="st-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </FormField>
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
              <FormField label="Date of Birth (Optional)" htmlFor="st-dob">
                <Input
                  id="st-dob"
                  type="date"
                  value={dateOfBirth}
                  onChange={(e) => setDateOfBirth(e.target.value)}
                />
              </FormField>
              <FormField label="Preferred Language" htmlFor="st-lang">
                <Select
                  id="st-lang"
                  value={preferredLanguage}
                  onChange={(e) => setPreferredLanguage(e.target.value as "es" | "en")}
                  options={[
                    { value: "es", label: "Español" },
                    { value: "en", label: "English" },
                  ]}
                />
              </FormField>
              <FormField label="Learning Modality" htmlFor="st-mod">
                <Select
                  id="st-mod"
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

            <FormField label="Address (Optional)" htmlFor="st-addr">
              <Input
                id="st-addr"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
              />
            </FormField>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <FormField label="Academic Program" htmlFor="st-prog" required>
                <Select
                  id="st-prog"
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

              <FormField label="Initial Academic Level" htmlFor="st-lvl" required>
                <Select
                  id="st-lvl"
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

            <FormField label="Administrative Notes" htmlFor="st-notes">
              <Textarea
                id="st-notes"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </FormField>

            <div className="flex items-center gap-3 pt-2">
              <Button type="submit" variant="primary" size="lg" isLoading={submitting}>
                Register Student
              </Button>
              <Link
                href="/admin/students"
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
