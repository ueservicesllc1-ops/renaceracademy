import crypto from "crypto";
import {
  CREDENTIAL_CATEGORY_LABELS,
  type CertificateDocument,
  type CertificatePolicyDocument,
  type CertificateSnapshotV1,
  type CredentialCategory,
  type OfficialAcademicTranscript,
  type PublicCertificateVerificationResult,
} from "@/lib/db/certificates-models";
import type {
  AssessmentResultDocument,
  GradebookRecordDocument,
  StudentCompetencyProgressDocument,
  AcademicProgressionRequestDocument,
} from "@/lib/db/assessment-models";
import type { AttendanceDocument } from "@/lib/db/operations-models";
import { sanitizeResultForStudentOrParent } from "@/lib/assessments/grading-engine";

export const DEFAULT_CERTIFICATE_POLICY: CertificatePolicyDocument = {
  id: "certificatePolicy",
  signatories: [
    {
      name: "General Director [Configure in Settings]",
      titleEn: "General Director",
      titleEs: "Director General",
    },
    {
      name: "Academic Director [Configure in Settings]",
      titleEn: "Academic Director",
      titleEs: "Director Académico",
    },
  ],
  financialClearancePolicy: "warn_admin",
  defaultLanguage: "es",
  institutionalSealText: "RENACER MUSIC ACADEMY • NEW JERSEY, USA",
  updatedAt: "",
  updatedByUid: null,
};

// Unambiguous 32-character Base32 alphabet (5 bits per char x 12 chars = 60 bits entropy)
const VERIFICATION_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function generateVerificationCode(): string {
  const bytes = crypto.randomBytes(12);
  let raw = "";
  for (let i = 0; i < 12; i++) {
    raw += VERIFICATION_ALPHABET[bytes[i] % VERIFICATION_ALPHABET.length];
  }
  return `RMA-${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}`;
}

export function buildCertificateNumber(
  category: CredentialCategory,
  issuedYear: number,
  uniqueToken: string
): string {
  const shortCode = CREDENTIAL_CATEGORY_LABELS[category].shortCode;
  const cleanToken = uniqueToken.replace(/[^A-Z0-9]/gi, "").toUpperCase().slice(0, 6);
  return `RMA-${issuedYear}-${shortCode}-${cleanToken}`;
}

export function buildCertificateDedupKey(params: {
  studentId: string;
  credentialCategory: CredentialCategory;
  programId: string | null;
  academicLevelId: string | null;
  courseId: string | null;
  academicPeriodId: string | null;
}): string {
  return [
    params.studentId.trim(),
    params.credentialCategory,
    params.programId ?? "none",
    params.academicLevelId ?? "none",
    params.courseId ?? "none",
    params.credentialCategory === "participation_certificate" ||
    params.credentialCategory === "academic_excellence_recognition"
      ? params.academicPeriodId ?? "none"
      : "all",
  ].join("::");
}

function normStr(val: string | null | undefined): string | null {
  if (val === null || val === undefined) return null;
  const trimmed = val.trim().normalize("NFC");
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Deterministic canonical JSON serialization for CertificateSnapshotV1.
 * Fixed alphabetical field ordering + NFC Unicode normalization guarantees identical
 * SHA-256 digests across runtimes and detects any silent field tampering.
 */
export function serializeCanonicalSnapshot(
  snapshot: CertificateSnapshotV1
): string {
  const canonical = {
    academicLevelId: snapshot.academicLevelId ?? null,
    academicLevelNameEn: normStr(snapshot.academicLevelNameEn),
    academicLevelNameEs: normStr(snapshot.academicLevelNameEs),
    certificateNumber: snapshot.certificateNumber.trim().toUpperCase(),
    completionDate: snapshot.completionDate.trim(),
    courseTitleEn: normStr(snapshot.courseTitleEn),
    courseTitleEs: normStr(snapshot.courseTitleEs),
    credentialCategory: snapshot.credentialCategory,
    curriculumVersionNumber: snapshot.curriculumVersionNumber ?? null,
    institutionLocation: snapshot.institutionLocation.trim().normalize("NFC"),
    institutionName: snapshot.institutionName.trim().normalize("NFC"),
    issuedDate: snapshot.issuedDate.trim(),
    programId: normStr(snapshot.programId),
    programNameEn: normStr(snapshot.programNameEn),
    programNameEs: normStr(snapshot.programNameEs),
    recognitionNoteEn: normStr(snapshot.recognitionNoteEn),
    recognitionNoteEs: normStr(snapshot.recognitionNoteEs),
    recipientFullName: snapshot.recipientFullName.trim().normalize("NFC"),
    schemaVersion: 1,
    signatories: snapshot.signatories.map((s) => ({
      name: s.name.trim().normalize("NFC"),
      titleEn: s.titleEn.trim().normalize("NFC"),
      titleEs: s.titleEs.trim().normalize("NFC"),
    })),
    verificationCode: snapshot.verificationCode.trim().toUpperCase(),
  };
  return JSON.stringify(canonical);
}

export function computeSnapshotIntegrityHash(
  snapshot: CertificateSnapshotV1
): string {
  const canonical = serializeCanonicalSnapshot(snapshot);
  return crypto.createHash("sha256").update(canonical, "utf8").digest("hex");
}

export function verifySnapshotIntegrityHash(
  snapshot: CertificateSnapshotV1,
  expectedHash: string
): boolean {
  if (!expectedHash || !/^[a-f0-9]{64}$/i.test(expectedHash)) return false;
  const actual = computeSnapshotIntegrityHash(snapshot);
  const a = Buffer.from(actual, "hex");
  const b = Buffer.from(expectedHash.toLowerCase(), "hex");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export interface CredentialEligibilityInput {
  credentialCategory: CredentialCategory;
  programId: string | null;
  academicLevelId: string | null;
  courseId: string | null;
  hasProgramEnrollment: boolean;
  hasApprovedLevelProgression: boolean;
  hasPassingPublishedFinalGrade: boolean;
  hasCompletedDigitalCourse: boolean;
  studentLifecycleStatus: string;
  hasActiveOrHistoricalParticipation: boolean;
  hasRecognitionBasis: boolean;
}

/**
 * Authoritative Academic Eligibility Evaluator across all 5 institutional credential categories.
 * Strictly separates digital course completion from academic level completion and full program graduation.
 * Completely independent of financial balances.
 */
export function evaluateCredentialEligibility(
  input: CredentialEligibilityInput
): { eligible: boolean; missingRequirements: string[] } {
  const missing: string[] = [];

  switch (input.credentialCategory) {
    case "level_completion_certificate": {
      if (!input.programId) missing.push("Academic program is required");
      if (!input.academicLevelId) missing.push("Academic level is required");
      if (!input.hasProgramEnrollment) {
        missing.push("Student must have an authoritative enrollment in this program");
      }
      if (!input.hasApprovedLevelProgression && !input.hasPassingPublishedFinalGrade) {
        missing.push(
          "Requires an approved level progression request or a published passing final gradebook record for this level"
        );
      }
      break;
    }

    case "digital_course_certificate": {
      if (!input.courseId) missing.push("Digital course ID is required");
      if (!input.hasCompletedDigitalCourse) {
        missing.push(
          "Student must have completed all required lessons and evaluations in the digital course (studentCourseProgress.isCompleted === true)"
        );
      }
      break;
    }

    case "program_graduation_diploma": {
      if (!input.programId) missing.push("Academic program is required");
      if (!input.hasProgramEnrollment) {
        missing.push("Student must have an authoritative enrollment in this program");
      }
      if (
        input.studentLifecycleStatus !== "graduated" &&
        input.studentLifecycleStatus !== "alumni"
      ) {
        missing.push(
          "Program Graduation Diploma requires student lifecycle status 'graduated' or 'alumni'"
        );
      }
      if (!input.hasApprovedLevelProgression && !input.hasPassingPublishedFinalGrade) {
        missing.push(
          "Requires verified terminal level progression approval or published passing final evaluation"
        );
      }
      break;
    }

    case "participation_certificate": {
      if (!input.hasActiveOrHistoricalParticipation) {
        missing.push(
          "Student must have an active or historical enrollment or class assignment"
        );
      }
      break;
    }

    case "academic_excellence_recognition": {
      if (!input.hasRecognitionBasis) {
        missing.push(
          "Requires a published passing academic record or an explicit bilingual recognition justification"
        );
      }
      break;
    }
  }

  return { eligible: missing.length === 0, missingRequirements: missing };
}

/**
 * Evaluates configurable financial clearance policy WITHOUT altering academic eligibility or grades.
 */
export function evaluateFinancialClearanceGate(params: {
  policy: CertificatePolicyDocument["financialClearancePolicy"];
  hasOverdueInvoices: boolean;
  outstandingBalanceCents: number;
  overrideReason?: string | null;
  actorRole: string;
}): {
  canProceed: boolean;
  warning: string | null;
  overrideApplied: boolean;
  error?: string;
} {
  const hasBalance = params.hasOverdueInvoices || params.outstandingBalanceCents > 0;
  if (!hasBalance || params.policy === "none") {
    return { canProceed: true, warning: null, overrideApplied: false };
  }

  if (params.policy === "warn_admin") {
    return {
      canProceed: true,
      warning:
        "Student billing account has an outstanding or overdue balance. Academic eligibility is unaffected; administrative review noted.",
      overrideApplied: false,
    };
  }

  // require_director_override
  const isDirector =
    params.actorRole === "super_admin" || params.actorRole === "general_director";
  const reason = (params.overrideReason ?? "").trim();
  if (isDirector && reason.length >= 10) {
    return {
      canProceed: true,
      warning: null,
      overrideApplied: true,
    };
  }

  return {
    canProceed: false,
    warning: null,
    overrideApplied: false,
    error:
      "Institutional financial clearance policy requires a General Director or Super Admin explicit override reason (min 10 chars) while an overdue balance exists. Academic grades and eligibility remain unaffected.",
  };
}

/**
 * Builds the strictly allowlisted non-PII public verification payload.
 */
export function buildPublicVerificationPayload(
  cert: CertificateDocument
): PublicCertificateVerificationResult {
  const s = cert.snapshot;
  const integrityVerified = verifySnapshotIntegrityHash(s, cert.integrityHash);

  return {
    verificationCode: s.verificationCode,
    certificateNumber: s.certificateNumber,
    status: cert.status,
    integrityVerified,
    credentialCategory: s.credentialCategory,
    credentialLabel: {
      en: CREDENTIAL_CATEGORY_LABELS[s.credentialCategory].en,
      es: CREDENTIAL_CATEGORY_LABELS[s.credentialCategory].es,
    },
    recipientFullName: s.recipientFullName,
    programName:
      s.programNameEn && s.programNameEs
        ? { en: s.programNameEn, es: s.programNameEs }
        : null,
    academicLevelName:
      s.academicLevelNameEn && s.academicLevelNameEs
        ? { en: s.academicLevelNameEn, es: s.academicLevelNameEs }
        : null,
    courseTitle:
      s.courseTitleEn && s.courseTitleEs
        ? { en: s.courseTitleEn, es: s.courseTitleEs }
        : null,
    completionDate: s.completionDate,
    issuedDate: s.issuedDate,
    institutionName: s.institutionName,
    institutionLocation: s.institutionLocation,
    revokedAt: cert.status === "revoked" ? cert.revokedAt : null,
  };
}

/**
 * Pure Official Academic Transcript assembler.
 * - Includes ONLY published assessment results (strips privateTeacherNotes).
 * - Preserves `weightedPercentage: null` for incomplete gradebooks (never coerces to 0).
 * - Excludes revoked certificates from active achievements.
 */
export function assembleOfficialTranscript(params: {
  student: OfficialAcademicTranscript["student"];
  enrollments: OfficialAcademicTranscript["enrollments"];
  results: AssessmentResultDocument[];
  gradebookRecords: GradebookRecordDocument[];
  competencies: StudentCompetencyProgressDocument[];
  attendance: AttendanceDocument[];
  progressionRequests: AcademicProgressionRequestDocument[];
  certificates: CertificateDocument[];
  generatedAtUtc?: string;
}): OfficialAcademicTranscript {
  const publishedGrades = params.results
    .filter((r) => r.status === "published")
    .map((r) => sanitizeResultForStudentOrParent(r))
    .filter((r): r is NonNullable<typeof r> => r !== null)
    .map((r) => ({
      assessmentId: r.assessmentId,
      programId: r.programId,
      academicLevelId: r.academicLevelId,
      subjectId: r.subjectId,
      rawScore: r.rawScore,
      maxScore: r.maxScore,
      percentageScore: r.percentageScore,
      performanceLabel: r.performanceLabel,
      passed: r.passed,
      publishedAt: r.publishedAt ?? r.evaluatedAt,
    }));

  const gradebookSummaries = params.gradebookRecords.map((g) => ({
    classGroupId: g.classGroupId,
    programId: g.programId,
    academicLevelId: g.academicLevelId,
    weightedPercentage: g.isComplete ? g.weightedPercentage : null,
    performanceLabel: g.isComplete ? g.performanceLabel : null,
    passed: g.isComplete ? g.passed : null,
    isComplete: g.isComplete,
    completedAssessmentCount: g.completedAssessmentCount,
    totalAssessmentCount: g.totalAssessmentCount,
  }));

  let presentCount = 0;
  let lateCount = 0;
  let excusedCount = 0;
  let absentCount = 0;
  for (const a of params.attendance) {
    if (a.status === "present") presentCount += 1;
    else if (a.status === "late") lateCount += 1;
    else if (a.status === "excused") excusedCount += 1;
    else if (a.status === "absent") absentCount += 1;
  }
  const totalRecordedSessions = params.attendance.length;
  const attendanceRatePercentage =
    totalRecordedSessions > 0
      ? Math.round(((presentCount + lateCount) / totalRecordedSessions) * 100)
      : null;

  const issuedCredentials = params.certificates
    .filter((c) => c.status === "valid")
    .map((c) => ({
      certificateNumber: c.snapshot.certificateNumber,
      verificationCode: c.snapshot.verificationCode,
      credentialCategory: c.snapshot.credentialCategory,
      programName:
        c.snapshot.programNameEn && c.snapshot.programNameEs
          ? { en: c.snapshot.programNameEn, es: c.snapshot.programNameEs }
          : null,
      academicLevelName:
        c.snapshot.academicLevelNameEn && c.snapshot.academicLevelNameEs
          ? {
              en: c.snapshot.academicLevelNameEn,
              es: c.snapshot.academicLevelNameEs,
            }
          : null,
      courseTitle:
        c.snapshot.courseTitleEn && c.snapshot.courseTitleEs
          ? { en: c.snapshot.courseTitleEn, es: c.snapshot.courseTitleEs }
          : null,
      issuedDate: c.snapshot.issuedDate,
      completionDate: c.snapshot.completionDate,
    }));

  return {
    generatedAtUtc: params.generatedAtUtc ?? new Date().toISOString(),
    institutionName: "RENACER MUSIC ACADEMY",
    institutionLocation: "New Jersey, United States",
    student: params.student,
    enrollments: params.enrollments,
    publishedGrades,
    gradebookSummaries,
    competenciesAchieved: params.competencies.map((c) => ({
      competencyId: c.competencyId,
      programId: c.programId,
      academicLevelId: c.academicLevelId,
      state: c.state,
      evaluatedAt: c.evaluatedAt,
    })),
    attendanceSummary: {
      totalRecordedSessions,
      presentCount,
      lateCount,
      excusedCount,
      absentCount,
      attendanceRatePercentage,
    },
    progressionHistory: params.progressionRequests.map((p) => ({
      id: p.id,
      programId: p.programId,
      currentLevelId: p.fromAcademicLevelId,
      targetLevelId: p.toAcademicLevelId,
      status: p.status,
      decidedAt: p.decidedAt,
    })),
    issuedCredentials,
  };
}
