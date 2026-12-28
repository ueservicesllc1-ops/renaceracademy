import { z } from "zod";
import {
  OFFICIAL_ACADEMIC_LEVEL_IDS,
  type AcademicLevelId,
} from "./models";

export const CREDENTIAL_CATEGORIES = [
  "level_completion_certificate",
  "digital_course_certificate",
  "program_graduation_diploma",
  "participation_certificate",
  "academic_excellence_recognition",
] as const;
export type CredentialCategory = (typeof CREDENTIAL_CATEGORIES)[number];

export const CREDENTIAL_CATEGORY_LABELS: Record<
  CredentialCategory,
  { en: string; es: string; shortCode: string }
> = {
  level_completion_certificate: {
    en: "Level Completion Certificate",
    es: "Certificado de Finalización de Nivel",
    shortCode: "LVL",
  },
  digital_course_certificate: {
    en: "Digital Course Completion Certificate",
    es: "Certificado de Curso Digital",
    shortCode: "CRS",
  },
  program_graduation_diploma: {
    en: "Program Graduation Diploma",
    es: "Diploma de Graduación de Programa",
    shortCode: "DIP",
  },
  participation_certificate: {
    en: "Participation Certificate",
    es: "Certificado de Participación",
    shortCode: "PAR",
  },
  academic_excellence_recognition: {
    en: "Academic Excellence Recognition",
    es: "Reconocimiento de Excelencia Académica",
    shortCode: "EXC",
  },
};

export const CERTIFICATE_STATUSES = [
  "valid",
  "revoked",
  "superseded",
] as const;
export type CertificateStatus = (typeof CERTIFICATE_STATUSES)[number];

export const FINANCIAL_CLEARANCE_POLICIES = [
  "none",
  "warn_admin",
  "require_director_override",
] as const;
export type FinancialClearancePolicy =
  (typeof FINANCIAL_CLEARANCE_POLICIES)[number];

export interface CertificateSignatory {
  name: string;
  titleEn: string;
  titleEs: string;
}

/**
 * Stored at `institutionConfig/certificatePolicy` (no extra top-level collection).
 */
export interface CertificatePolicyDocument {
  id: "certificatePolicy";
  signatories: CertificateSignatory[];
  financialClearancePolicy: FinancialClearancePolicy;
  defaultLanguage: "es" | "en";
  institutionalSealText: string;
  updatedAt: string;
  updatedByUid: string | null;
}

/**
 * Immutable write-once snapshot serialized canonically for SHA-256 integrity hashing.
 */
export interface CertificateSnapshotV1 {
  schemaVersion: 1;
  academicLevelId: AcademicLevelId | null;
  academicLevelNameEn: string | null;
  academicLevelNameEs: string | null;
  certificateNumber: string;
  completionDate: string; // YYYY-MM-DD
  courseTitleEn: string | null;
  courseTitleEs: string | null;
  credentialCategory: CredentialCategory;
  curriculumVersionNumber: number | null;
  institutionLocation: string;
  institutionName: string;
  issuedDate: string; // YYYY-MM-DD
  programId: string | null;
  programNameEn: string | null;
  programNameEs: string | null;
  recognitionNoteEn: string | null;
  recognitionNoteEs: string | null;
  recipientFullName: string;
  signatories: CertificateSignatory[];
  verificationCode: string;
}

/**
 * Firestore document in reserved `certificates` collection.
 */
export interface CertificateDocument {
  id: string;
  certificateNumber: string;
  verificationCode: string;
  integrityHash: string; // Server-generated SHA-256 of canonical snapshot
  credentialCategory: CredentialCategory;
  studentId: string;
  programId: string | null;
  academicLevelId: AcademicLevelId | null;
  academicPeriodId: string | null;
  courseId: string | null;
  sourceProgressionRequestId: string | null;
  dedupKey: string; // Prevents duplicate active credentials for same student + target
  snapshot: CertificateSnapshotV1;
  status: CertificateStatus;
  replacesCertificateId: string | null;
  replacedByCertificateId: string | null;
  financialOverrideApproved: boolean;
  financialOverrideReason: string | null;
  issuedByUid: string;
  issuedAt: string;
  revokedByUid: string | null;
  revokedAt: string | null;
  revocationReason: string | null;
  createdAt: string;
  updatedAt: string;
}

/**
 * Strict non-PII allowlisted public verification payload.
 */
export interface PublicCertificateVerificationResult {
  verificationCode: string;
  certificateNumber: string;
  status: CertificateStatus;
  integrityVerified: boolean;
  credentialCategory: CredentialCategory;
  credentialLabel: { en: string; es: string };
  recipientFullName: string;
  programName: { en: string; es: string } | null;
  academicLevelName: { en: string; es: string } | null;
  courseTitle: { en: string; es: string } | null;
  completionDate: string;
  issuedDate: string;
  institutionName: string;
  institutionLocation: string;
  revokedAt: string | null;
}

/**
 * Server-assembled Official Bilingual Academic Transcript (never rewrites historical records).
 */
export interface OfficialAcademicTranscript {
  generatedAtUtc: string;
  institutionName: string;
  institutionLocation: string;
  student: {
    studentCode: string;
    fullName: string;
    lifecycleStatus: string;
    preferredLanguage: "es" | "en";
  };
  enrollments: Array<{
    enrollmentId: string;
    programId: string;
    programName: { en: string; es: string };
    academicLevelId: AcademicLevelId;
    academicLevelName: { en: string; es: string };
    academicPeriodId: string;
    modality: string;
    enrollmentStatus: string;
    enrollmentDate: string;
  }>;
  publishedGrades: Array<{
    assessmentId: string;
    programId: string;
    academicLevelId: AcademicLevelId;
    subjectId: string;
    rawScore: number;
    maxScore: number;
    percentageScore: number;
    performanceLabel: string;
    passed: boolean;
    publishedAt: string;
  }>;
  gradebookSummaries: Array<{
    classGroupId: string;
    programId: string;
    academicLevelId: AcademicLevelId;
    /** null indicates incomplete/not yet evaluated — NEVER coerced to 0 */
    weightedPercentage: number | null;
    performanceLabel: string | null;
    passed: boolean | null;
    isComplete: boolean;
    completedAssessmentCount: number;
    totalAssessmentCount: number;
  }>;
  competenciesAchieved: Array<{
    competencyId: string;
    programId: string;
    academicLevelId: AcademicLevelId;
    state: string;
    evaluatedAt: string;
  }>;
  attendanceSummary: {
    totalRecordedSessions: number;
    presentCount: number;
    lateCount: number;
    excusedCount: number;
    absentCount: number;
    /** null if 0 recorded sessions — never fabricated */
    attendanceRatePercentage: number | null;
  };
  progressionHistory: Array<{
    id: string;
    programId: string;
    currentLevelId: AcademicLevelId;
    targetLevelId: AcademicLevelId;
    status: string;
    decidedAt: string | null;
  }>;
  issuedCredentials: Array<{
    certificateNumber: string;
    verificationCode: string;
    credentialCategory: CredentialCategory;
    programName: { en: string; es: string } | null;
    academicLevelName: { en: string; es: string } | null;
    courseTitle: { en: string; es: string } | null;
    issuedDate: string;
    completionDate: string;
  }>;
}

// -----------------------------------------------------------------------------
// Phase 14 Zod Validation Schemas
// -----------------------------------------------------------------------------

const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

export const updateCertificatePolicySchema = z.object({
  signatories: z
    .array(
      z.object({
        name: z.string().trim().min(2).max(120),
        titleEn: z.string().trim().min(2).max(120),
        titleEs: z.string().trim().min(2).max(120),
      })
    )
    .min(1, "At least one authorized signatory is required")
    .max(4),
  financialClearancePolicy: z.enum(FINANCIAL_CLEARANCE_POLICIES),
  defaultLanguage: z.enum(["es", "en"]).default("es"),
  institutionalSealText: z.string().trim().min(4).max(160),
});

export const issueCertificateSchema = z.object({
  studentId: z.string().trim().min(1),
  credentialCategory: z.enum(CREDENTIAL_CATEGORIES),
  programId: z.string().trim().nullable().optional().default(null),
  academicLevelId: z
    .enum(OFFICIAL_ACADEMIC_LEVEL_IDS)
    .nullable()
    .optional()
    .default(null),
  academicPeriodId: z.string().trim().nullable().optional().default(null),
  courseId: z.string().trim().nullable().optional().default(null),
  completionDate: z.string().regex(dateRegex, "Completion date must be YYYY-MM-DD"),
  recognitionNoteEn: z.string().trim().max(400).nullable().optional().default(null),
  recognitionNoteEs: z.string().trim().max(400).nullable().optional().default(null),
  financialOverrideReason: z.string().trim().max(500).nullable().optional().default(null),
});

export const revokeOrReissueCertificateSchema = z
  .object({
    action: z.enum(["revoke", "reissue"]),
    reason: z
      .string()
      .trim()
      .min(10, "An explicit reason (min 10 characters) is required")
      .max(1000),
  });
