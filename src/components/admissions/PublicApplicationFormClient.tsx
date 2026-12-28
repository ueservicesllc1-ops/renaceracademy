"use client";

import * as React from "react";
import Link from "next/link";
import { isMinorApplicant } from "@/lib/admissions/lifecycle-engine";
import { MODALITIES, OFFICIAL_ACADEMIC_LEVEL_IDS } from "@/lib/db/models";
import {
  Alert,
  Button,
  Card,
  FormField,
  Input,
  Select,
  Textarea,
} from "@/components/ui";

const PROGRAMS = [
  { value: "piano", label: "Piano & Keyboard / Piano y Teclado" },
  { value: "guitar", label: "Acoustic & Electric Guitar / Guitarra" },
  { value: "bass", label: "Electric Bass / Bajo Eléctrico" },
  { value: "drums", label: "Drums & Percussion / Batería y Percusión" },
  { value: "singing", label: "Singing & Vocal Training / Canto" },
  { value: "music_production", label: "Music Production / Producción Musical" },
];

export function PublicApplicationFormClient() {
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [submittedResult, setSubmittedResult] = React.useState<{
    trackingCode: string;
    status: string;
  } | null>(null);

  const [fullLegalName, setFullLegalName] = React.useState("");
  const [preferredName, setPreferredName] = React.useState("");
  const [dateOfBirth, setDateOfBirth] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [residentialAddress, setResidentialAddress] = React.useState("");
  const [country, setCountry] = React.useState("United States");
  const [preferredLanguage, setPreferredLanguage] = React.useState<"es" | "en">("es");
  const [programId, setProgramId] = React.useState("piano");
  const [instrumentOrSpecialization, setInstrumentOrSpecialization] = React.useState("Piano");
  const [preferredModality, setPreferredModality] = React.useState("in_person");
  const [preferredAcademicLevel, setPreferredAcademicLevel] = React.useState("initiation");
  const [previousMusicalExperience, setPreviousMusicalExperience] = React.useState("");
  const [musicalGoals, setMusicalGoals] = React.useState("");
  const [preferredSchedule, setPreferredSchedule] = React.useState("");
  const [additionalComments, setAdditionalComments] = React.useState("");

  // Minor guardian fields
  const [guardianFullName, setGuardianFullName] = React.useState("");
  const [guardianEmail, setGuardianEmail] = React.useState("");
  const [guardianPhone, setGuardianPhone] = React.useState("");
  const [guardianRelationship, setGuardianRelationship] = React.useState("");
  const [guardianConsent, setGuardianConsent] = React.useState(false);
  const [websiteHp, setWebsiteHp] = React.useState("");

  const isMinor = Boolean(dateOfBirth && isMinorApplicant(dateOfBirth));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/public/admissions/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullLegalName,
          preferredName,
          dateOfBirth,
          email,
          phone,
          residentialAddress,
          country,
          preferredLanguage,
          programId,
          instrumentOrSpecialization,
          preferredModality,
          preferredAcademicLevel,
          previousMusicalExperience,
          musicalGoals,
          preferredSchedule,
          additionalComments,
          guardianFullName,
          guardianEmail,
          guardianPhone,
          guardianRelationship,
          guardianConsent,
          websiteHp,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Could not submit application");
      setSubmittedResult({
        trackingCode: data.trackingCode,
        status: data.status,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Submission failed");
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedResult) {
    return (
      <Card>
        <Alert variant="success" title="Application Submitted / Solicitud Enviada">
          Your official application has been received by Renacer Music Academy. Save your tracking code below to check your status at any time.
        </Alert>
        <div className="mt-6 rounded border border-gold-600/40 bg-warm-ivory p-5 text-center">
          <p className="text-xs uppercase tracking-widest text-neutral-gray">
            Tracking Code / Código de Seguimiento
          </p>
          <p className="mt-2 font-serif text-3xl text-charcoal">
            {submittedResult.trackingCode}
          </p>
          <p className="mt-2 text-xs text-neutral-gray">
            Status: {submittedResult.status}
          </p>
        </div>
        <div className="mt-6 flex justify-center gap-3">
          <Link href="/admissions/application-status">
            <Button>Check Application Status</Button>
          </Link>
          <Link href="/">
            <Button variant="outline">Return Home</Button>
          </Link>
        </div>
      </Card>
    );
  }

  return (
    <Card>
      {error && (
        <div className="mb-4">
          <Alert variant="error" title="Submission Error">
            {error}
          </Alert>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Honeypot anti-spam field */}
        <input
          type="text"
          name="websiteHp"
          value={websiteHp}
          onChange={(e) => setWebsiteHp(e.target.value)}
          tabIndex={-1}
          autoComplete="off"
          className="hidden"
          aria-hidden="true"
        />

        <div>
          <h3 className="mb-3 font-serif text-lg text-charcoal">
            1. Applicant Information / Información del Solicitante
          </h3>
          <div className="grid gap-4 md:grid-cols-2">
            <FormField label="Full Legal Name / Nombre Legal Completo" required>
              <Input value={fullLegalName} onChange={(e) => setFullLegalName(e.target.value)} required />
            </FormField>
            <FormField label="Preferred Name / Nombre Preferido">
              <Input value={preferredName} onChange={(e) => setPreferredName(e.target.value)} />
            </FormField>
            <FormField label="Date of Birth / Fecha de Nacimiento" required>
              <Input type="date" value={dateOfBirth} onChange={(e) => setDateOfBirth(e.target.value)} required />
            </FormField>
            <FormField label="Preferred Language / Idioma Preferido" required>
              <Select
                value={preferredLanguage}
                onChange={(e) => setPreferredLanguage(e.target.value === "en" ? "en" : "es")}
                options={[
                  { value: "es", label: "Español" },
                  { value: "en", label: "English" },
                ]}
              />
            </FormField>
            <FormField label="Email / Correo Electrónico" required>
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </FormField>
            <FormField label="Phone / Teléfono" required>
              <Input value={phone} onChange={(e) => setPhone(e.target.value)} required />
            </FormField>
            <FormField label="Residential Address / Dirección" required>
              <Input value={residentialAddress} onChange={(e) => setResidentialAddress(e.target.value)} required />
            </FormField>
            <FormField label="Country / País" required>
              <Input value={country} onChange={(e) => setCountry(e.target.value)} required />
            </FormField>
          </div>
        </div>

        {isMinor && (
          <div className="rounded border border-gold-600/40 bg-warm-ivory/60 p-4 space-y-4">
            <h3 className="font-serif text-lg text-charcoal">
              Parent / Guardian Authorization (Required for Minors)
            </h3>
            <div className="grid gap-4 md:grid-cols-2">
              <FormField label="Guardian Full Name" required>
                <Input value={guardianFullName} onChange={(e) => setGuardianFullName(e.target.value)} required />
              </FormField>
              <FormField label="Relationship (Mother, Father, Legal Guardian)" required>
                <Input value={guardianRelationship} onChange={(e) => setGuardianRelationship(e.target.value)} required />
              </FormField>
              <FormField label="Guardian Email" required>
                <Input type="email" value={guardianEmail} onChange={(e) => setGuardianEmail(e.target.value)} required />
              </FormField>
              <FormField label="Guardian Phone" required>
                <Input value={guardianPhone} onChange={(e) => setGuardianPhone(e.target.value)} required />
              </FormField>
            </div>
            <label className="flex items-start gap-2 text-sm text-charcoal">
              <input
                type="checkbox"
                checked={guardianConsent}
                onChange={(e) => setGuardianConsent(e.target.checked)}
                required
                className="mt-1"
              />
              <span>
                I confirm that I am the parent or legal guardian of the applicant and authorize this admissions application.
              </span>
            </label>
          </div>
        )}

        <div>
          <h3 className="mb-3 font-serif text-lg text-charcoal">
            2. Academic Program & Musical Background / Programa Académico
          </h3>
          <div className="grid gap-4 md:grid-cols-2">
            <FormField label="Program of Interest / Programa" required>
              <Select value={programId} onChange={(e) => setProgramId(e.target.value)} options={PROGRAMS} />
            </FormField>
            <FormField label="Instrument or Specialization" required>
              <Input
                value={instrumentOrSpecialization}
                onChange={(e) => setInstrumentOrSpecialization(e.target.value)}
                required
              />
            </FormField>
            <FormField label="Preferred Modality / Modalidad" required>
              <Select
                value={preferredModality}
                onChange={(e) => setPreferredModality(e.target.value)}
                options={MODALITIES.map((m) => ({ value: m, label: m.replace(/_/g, " ") }))}
              />
            </FormField>
            <FormField label="Preferred Academic Level / Nivel" required>
              <Select
                value={preferredAcademicLevel}
                onChange={(e) => setPreferredAcademicLevel(e.target.value)}
                options={OFFICIAL_ACADEMIC_LEVEL_IDS.map((l) => ({ value: l, label: l }))}
              />
            </FormField>
          </div>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <FormField label="Previous Musical Experience">
              <Textarea rows={3} value={previousMusicalExperience} onChange={(e) => setPreviousMusicalExperience(e.target.value)} />
            </FormField>
            <FormField label="Musical Goals">
              <Textarea rows={3} value={musicalGoals} onChange={(e) => setMusicalGoals(e.target.value)} />
            </FormField>
            <FormField label="Preferred Schedule">
              <Input value={preferredSchedule} onChange={(e) => setPreferredSchedule(e.target.value)} placeholder="e.g., Weekday afternoons / Saturdays" />
            </FormField>
            <FormField label="Additional Comments">
              <Input value={additionalComments} onChange={(e) => setAdditionalComments(e.target.value)} />
            </FormField>
          </div>
        </div>

        <div className="flex justify-end">
          <Button type="submit" disabled={submitting}>
            {submitting ? "Submitting..." : "Submit Application / Enviar Solicitud"}
          </Button>
        </div>
      </form>
    </Card>
  );
}
