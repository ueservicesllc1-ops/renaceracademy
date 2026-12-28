"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";
import {
  CREDENTIAL_CATEGORIES,
  CREDENTIAL_CATEGORY_LABELS,
  type CredentialCategory,
} from "@/lib/db/certificates-models";

export default function AdminIssueCertificatePage() {
  const router = useRouter();
  const [studentId, setStudentId] = useState("");
  const [credentialCategory, setCredentialCategory] =
    useState<CredentialCategory>("level_completion_certificate");
  const [programId, setProgramId] = useState("piano");
  const [academicLevelId, setAcademicLevelId] = useState("beginner");
  const [academicPeriodId, setAcademicPeriodId] = useState("");
  const [courseId, setCourseId] = useState("");
  const [completionDate, setCompletionDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [recognitionNoteEn, setRecognitionNoteEn] = useState("");
  const [recognitionNoteEs, setRecognitionNoteEs] = useState("");
  const [financialOverrideReason, setFinancialOverrideReason] = useState("");
  const [eligibility, setEligibility] = useState<{
    academicEligible: boolean;
    missingRequirements: string[];
    financialStatus: {
      hasOverdueInvoices: boolean;
      outstandingBalanceCents: number;
      policy: string;
    };
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function checkEligibility() {
    setError(null);
    setEligibility(null);
    try {
      const sp = new URLSearchParams({
        studentId: studentId.trim(),
        credentialCategory,
      });
      if (programId) sp.set("programId", programId);
      if (academicLevelId) sp.set("academicLevelId", academicLevelId);
      if (courseId.trim()) sp.set("courseId", courseId.trim());
      const res = await fetch(`/api/admin/certificates/eligibility?${sp.toString()}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Eligibility check failed");
      setEligibility(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Check failed");
    }
  }

  async function handleIssue(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/certificates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId: studentId.trim(),
          credentialCategory,
          programId:
            credentialCategory === "digital_course_certificate"
              ? programId || null
              : programId || null,
          academicLevelId:
            credentialCategory === "level_completion_certificate" ||
            credentialCategory === "program_graduation_diploma"
              ? academicLevelId
              : null,
          academicPeriodId: academicPeriodId.trim() || null,
          courseId:
            credentialCategory === "digital_course_certificate"
              ? courseId.trim() || null
              : null,
          completionDate,
          recognitionNoteEn: recognitionNoteEn.trim() || null,
          recognitionNoteEs: recognitionNoteEs.trim() || null,
          financialOverrideReason: financialOverrideReason.trim() || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Issuance failed");
      router.push(`/admin/certificates/${json.certificate.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not issue credential");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Issue Official Certificate or Diploma"
        description="Verify authoritative academic eligibility first. Digital course certificates are strictly distinct from academic level completion and full program graduation diplomas."
      />

      {error && (
        <Alert variant="error" title="Issuance Blocked">
          {error}
        </Alert>
      )}

      {eligibility && (
        <div className="space-y-3">
          <Alert
            variant={eligibility.academicEligible ? "success" : "warning"}
            title={
              eligibility.academicEligible
                ? "Academic Eligibility Verified"
                : "Academic Requirements Incomplete"
            }
          >
            {eligibility.academicEligible
              ? "Student meets the authoritative academic criteria for this credential category."
              : eligibility.missingRequirements.join(" • ")}
          </Alert>
          {(eligibility.financialStatus.hasOverdueInvoices ||
            eligibility.financialStatus.outstandingBalanceCents > 0) && (
            <Alert variant="info" title="Separate Financial Clearance Notice">
              Outstanding balance: $
              {(eligibility.financialStatus.outstandingBalanceCents / 100).toFixed(2)}{" "}
              (Policy: {eligibility.financialStatus.policy}). Academic eligibility is never altered by billing balances.
            </Alert>
          )}
        </div>
      )}

      <Card className="p-5">
        <form onSubmit={handleIssue} className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="text-xs font-medium text-[#171717]">Student ID</label>
              <Input
                required
                placeholder="Enter student Firestore ID"
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
              />
            </div>

            <div>
              <label className="text-xs font-medium text-[#171717]">
                Credential Category
              </label>
              <Select
                value={credentialCategory}
                onChange={(e) =>
                  setCredentialCategory(e.target.value as CredentialCategory)
                }
                options={CREDENTIAL_CATEGORIES.map((c) => ({
                  value: c,
                  label: CREDENTIAL_CATEGORY_LABELS[c].en,
                }))}
              />
            </div>

            <div>
              <label className="text-xs font-medium text-[#171717]">
                Academic Program
              </label>
              <Select
                value={programId}
                onChange={(e) => setProgramId(e.target.value)}
                options={[
                  { value: "piano", label: "Piano & Keyboard" },
                  { value: "guitar", label: "Acoustic & Electric Guitar" },
                  { value: "bass", label: "Electric Bass" },
                  { value: "drums", label: "Drums & Percussion" },
                  { value: "singing", label: "Singing & Vocal Training" },
                  { value: "music_production", label: "Music Production" },
                ]}
              />
            </div>

            <div>
              <label className="text-xs font-medium text-[#171717]">
                Academic Level
              </label>
              <Select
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
            </div>

            {credentialCategory === "digital_course_certificate" && (
              <div>
                <label className="text-xs font-medium text-[#171717]">
                  Digital Course ID
                </label>
                <Input
                  required
                  placeholder="Course document ID"
                  value={courseId}
                  onChange={(e) => setCourseId(e.target.value)}
                />
              </div>
            )}

            <div>
              <label className="text-xs font-medium text-[#171717]">
                Completion / Recognition Date
              </label>
              <Input
                type="date"
                required
                value={completionDate}
                onChange={(e) => setCompletionDate(e.target.value)}
              />
            </div>

            <div>
              <label className="text-xs font-medium text-[#171717]">
                Academic Period ID (optional)
              </label>
              <Input
                placeholder="e.g., 2027-spring"
                value={academicPeriodId}
                onChange={(e) => setAcademicPeriodId(e.target.value)}
              />
            </div>

            <div>
              <label className="text-xs font-medium text-[#171717]">
                Director Financial Override Reason (only if required by policy)
              </label>
              <Input
                placeholder="Min 10 characters if overriding financial policy"
                value={financialOverrideReason}
                onChange={(e) => setFinancialOverrideReason(e.target.value)}
              />
            </div>

            <div>
              <label className="text-xs font-medium text-[#171717]">
                Recognition Note — English (optional)
              </label>
              <Input
                value={recognitionNoteEn}
                onChange={(e) => setRecognitionNoteEn(e.target.value)}
              />
            </div>

            <div>
              <label className="text-xs font-medium text-[#171717]">
                Recognition Note — Spanish (optional)
              </label>
              <Input
                value={recognitionNoteEs}
                onChange={(e) => setRecognitionNoteEs(e.target.value)}
              />
            </div>
          </div>

          <div className="flex flex-wrap justify-between gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              disabled={!studentId.trim()}
              onClick={checkEligibility}
            >
              Check Academic Eligibility
            </Button>
            <Button type="submit" variant="gold" disabled={busy}>
              {busy ? "Issuing..." : "Issue Official Credential"}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
