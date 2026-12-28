import { z } from "zod";
import {
  MODALITIES,
  OFFICIAL_ACADEMIC_LEVEL_IDS,
  type AcademicLevelId,
  type Modality,
} from "./models";

export const APPLICATION_STATUSES = [
  "draft",
  "submitted",
  "under_review",
  "information_requested",
  "interview_scheduled",
  "accepted",
  "rejected",
  "waitlisted",
  "withdrawn",
  "archived",
] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export const STUDENT_LIFECYCLE_STATUSES = [
  "applicant",
  "admitted",
  "enrolled",
  "active",
  "inactive",
  "suspended",
  "withdrawn",
  "graduated",
  "alumni",
] as const;
export type StudentLifecycleStatus =
  (typeof STUDENT_LIFECYCLE_STATUSES)[number];

export const LIFECYCLE_ENROLLMENT_STATUSES = [
  "pending",
  "awaiting_payment",
  "active",
  "suspended",
  "cancelled",
  "completed",
] as const;
export type LifecycleEnrollmentStatus =
  (typeof LIFECYCLE_ENROLLMENT_STATUSES)[number];

export const ADMISSION_DOCUMENT_TYPES = [
  "identity_document",
  "guardian_authorization",
  "music_certificate",
  "audition_recording",
  "additional_requested",
] as const;
export type AdmissionDocumentType = (typeof ADMISSION_DOCUMENT_TYPES)[number];

export const ADMISSION_DOCUMENT_STATUSES = [
  "pending_review",
  "approved",
  "rejected",
  "reupload_requested",
] as const;
export type AdmissionDocumentStatus =
  (typeof ADMISSION_DOCUMENT_STATUSES)[number];

export const ADMISSION_DOCUMENT_UPLOAD_STATUSES = [
  "pending_upload",
  "uploaded",
  "upload_failed",
  "abandoned",
  "replaced",
] as const;
export type AdmissionDocumentUploadStatus =
  (typeof ADMISSION_DOCUMENT_UPLOAD_STATUSES)[number];

export interface AdmissionDocumentReviewEntry {
  status: AdmissionDocumentStatus;
  reviewNotes: string;
  reviewedByUid: string;
  reviewedAt: string;
}

export const ONBOARDING_TASK_KEYS = [
  "application_accepted",
  "student_account_created",
  "student_profile_completed",
  "guardian_verified",
  "documents_approved",
  "tuition_plan_assigned",
  "billing_account_created",
  "enrollment_confirmed",
  "academic_period_assigned",
  "program_assigned",
  "class_assigned",
  "initial_orientation_completed",
] as const;
export type OnboardingTaskKey = (typeof ONBOARDING_TASK_KEYS)[number];

// -----------------------------------------------------------------------------
// Phase 11 Firestore Document Interfaces
// -----------------------------------------------------------------------------

export interface ApplicationDocument {
  id: string;
  trackingCode: string; // e.g., RMA-APP-2026-A1B2C3
  duplicateKey: string; // `${email.toLowerCase()}::${programId}`
  fullLegalName: string;
  preferredName: string;
  dateOfBirth: string; // YYYY-MM-DD
  isMinor: boolean;
  email: string;
  phone: string;
  residentialAddress: string;
  country: string;
  preferredLanguage: "es" | "en";
  programId: string;
  instrumentOrSpecialization: string;
  preferredModality: Modality;
  preferredAcademicLevel: AcademicLevelId;
  previousMusicalExperience: string;
  musicalGoals: string;
  preferredSchedule: string;
  additionalComments: string;
  guardian: {
    fullName: string;
    email: string;
    phone: string;
    relationship: string;
    consentGranted: boolean;
  } | null;
  status: ApplicationStatus;
  assignedReviewerUid: string | null;
  internalNotes: string;
  decisionSummary: string;
  decidedByUid: string | null;
  decidedAt: string | null;
  convertedStudentId: string | null;
  convertedEnrollmentId: string | null;
  submittedAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface AdmissionDocumentRecord {
  id: string;
  applicationId: string;
  studentId?: string | null;
  documentType: AdmissionDocumentType;
  fileName: string;
  safeFileName: string;
  mimeType: string;
  fileSizeBytes: number;
  verifiedSizeBytes?: number | null;
  storageKey: string; // Private B2 object key (never exposed publicly)
  uploadStatus: AdmissionDocumentUploadStatus;
  uploadExpiresAt?: string | null;
  etag?: string | null;
  version: number;
  replacesDocumentId: string | null;
  replacedByDocumentId: string | null;
  status: AdmissionDocumentStatus;
  reviewNotes: string;
  reviewedByUid: string | null;
  reviewedAt: string | null;
  reviewHistory: AdmissionDocumentReviewEntry[];
  uploadedByUid: string;
  createdAt: string;
  updatedAt: string;
}

export interface AdmissionInterviewDocument {
  id: string;
  applicationId: string;
  appointmentType: "interview" | "audition";
  scheduledAtUtc: string;
  timeZone: string;
  modality: Modality;
  locationOrMeetingUrl: string;
  assignedEvaluatorUid: string;
  status: "scheduled" | "completed" | "rescheduled" | "cancelled";
  evaluationNotes: string;
  auditionCriteriaScores: Record<string, string>; // Descriptive program-configurable evaluations
  overallRecommendation: "recommend_accept" | "recommend_waitlist" | "needs_review" | "recommend_reject" | null;
  createdByUid: string;
  createdAt: string;
  updatedAt: string;
}

export interface AdmissionStatusHistoryDocument {
  id: string;
  applicationId: string;
  fromStatus: ApplicationStatus | null;
  toStatus: ApplicationStatus;
  reason: string;
  actorUid: string;
  createdAt: string;
}

export interface StudentLifecycleEventDocument {
  id: string;
  studentId: string;
  fromStatus: StudentLifecycleStatus | null;
  toStatus: StudentLifecycleStatus;
  effectiveDate: string; // YYYY-MM-DD
  reason: string;
  actorUid: string;
  createdAt: string;
}

export interface GuardianRelationshipDocument {
  id: string;
  studentId: string;
  guardianUserId: string | null;
  fullName: string;
  email: string;
  phone: string;
  relationshipType: string;
  isPrimaryGuardian: boolean;
  isEmergencyContact: boolean;
  isResponsiblePayer: boolean;
  verificationStatus: "pending" | "verified" | "revoked";
  verifiedByUid: string | null;
  verifiedAt: string | null;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface OnboardingTaskState {
  key: OnboardingTaskKey;
  label: string;
  mandatory: boolean;
  completed: boolean;
  completedAt: string | null;
  completedByUid: string | null;
  notes: string;
}

export interface StudentOnboardingDocument {
  id: string; // Same as studentId
  studentId: string;
  applicationId: string | null;
  tasks: OnboardingTaskState[];
  completedMandatoryCount: number;
  totalMandatoryCount: number;
  completionPercentage: number;
  isComplete: boolean;
  updatedAt: string;
}

export interface AdmissionsSettingsDocument {
  id: string;
  applicationsOpen: boolean;
  requirePaymentBeforeActivation: boolean;
  mandatoryOnboardingTasks: OnboardingTaskKey[];
  auditionRequiredProgramIds: string[];
  updatedAt: string;
  updatedByUid: string | null;
}

// -----------------------------------------------------------------------------
// Phase 11 Zod Validation Schemas
// -----------------------------------------------------------------------------

const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

export const publicApplicationSchema = z
  .object({
    fullLegalName: z.string().trim().min(2, "Full legal name is required").max(140),
    preferredName: z.string().trim().max(100).optional().default(""),
    dateOfBirth: z.string().regex(dateRegex, "Date of birth must be YYYY-MM-DD"),
    email: z.string().trim().email("Valid email is required").toLowerCase(),
    phone: z.string().trim().min(7, "Phone number is required").max(30),
    residentialAddress: z.string().trim().min(4, "Residential address is required").max(250),
    country: z.string().trim().min(2, "Country is required").max(80),
    preferredLanguage: z.enum(["es", "en"]).default("es"),
    programId: z.string().trim().min(1, "Program of interest is required"),
    instrumentOrSpecialization: z.string().trim().min(2).max(100),
    preferredModality: z.enum(MODALITIES).default("in_person"),
    preferredAcademicLevel: z.enum(OFFICIAL_ACADEMIC_LEVEL_IDS).default("initiation"),
    previousMusicalExperience: z.string().trim().max(2000).optional().default(""),
    musicalGoals: z.string().trim().max(2000).optional().default(""),
    preferredSchedule: z.string().trim().max(300).optional().default(""),
    additionalComments: z.string().trim().max(2000).optional().default(""),
    guardianFullName: z.string().trim().max(140).optional().default(""),
    guardianEmail: z.string().trim().max(160).optional().default(""),
    guardianPhone: z.string().trim().max(30).optional().default(""),
    guardianRelationship: z.string().trim().max(60).optional().default(""),
    guardianConsent: z.boolean().optional().default(false),
    // Optional CAPTCHA token when provider is configured
    captchaToken: z.string().trim().max(4096).optional().default(""),
    // Anti-spam honeypot field (must remain empty for human applicants)
    websiteHp: z.string().max(0, "Invalid submission").optional().default(""),
  });

export const applicationStatusLookupSchema = z.object({
  trackingCode: z.string().trim().min(6).max(40),
  email: z.string().trim().email().toLowerCase(),
});

export const updateApplicationStatusSchema = z.object({
  toStatus: z.enum(APPLICATION_STATUSES),
  reason: z.string().trim().min(3).max(1000),
  assignedReviewerUid: z.string().trim().nullable().optional(),
  internalNotes: z.string().trim().max(3000).optional(),
  decisionSummary: z.string().trim().max(2000).optional(),
});

export const registerAdmissionDocumentSchema = z.object({
  applicationId: z.string().trim().min(1),
  documentType: z.enum(ADMISSION_DOCUMENT_TYPES),
  fileName: z.string().trim().min(1).max(200),
  mimeType: z.string().trim().min(3).max(120),
  fileSizeBytes: z.number().int().positive(),
});

export const reviewAdmissionDocumentSchema = z.object({
  documentId: z.string().trim().min(1),
  status: z.enum(["approved", "rejected", "reupload_requested"]),
  reviewNotes: z.string().trim().min(3).max(1000),
});

export const scheduleInterviewSchema = z.object({
  appointmentType: z.enum(["interview", "audition"]),
  scheduledAtUtc: z.string().trim().min(10).max(40),
  timeZone: z.string().trim().min(2).max(60).default("America/New_York"),
  modality: z.enum(MODALITIES).default("in_person"),
  locationOrMeetingUrl: z.string().trim().min(2).max(300),
  assignedEvaluatorUid: z.string().trim().min(1),
  evaluationNotes: z.string().trim().max(2000).optional().default(""),
});

export const convertAdmissionToEnrollmentSchema = z.object({
  programId: z.string().trim().min(1),
  academicLevelId: z.enum(OFFICIAL_ACADEMIC_LEVEL_IDS),
  academicPeriodId: z.string().trim().min(1),
  modality: z.enum(MODALITIES),
  tuitionPlanId: z.string().trim().nullable().optional(),
  responsiblePayerType: z
    .enum(["student", "parent_guardian", "sponsor"])
    .default("student"),
  responsiblePayerUid: z.string().trim().nullable().optional(),
  initialEnrollmentStatus: z
    .enum(["pending", "awaiting_payment"])
    .default("awaiting_payment"),
});

export const studentLifecycleTransitionSchema = z.object({
  toStatus: z.enum(STUDENT_LIFECYCLE_STATUSES),
  effectiveDate: z.string().regex(dateRegex, "Effective date must be YYYY-MM-DD"),
  reason: z.string().trim().min(3).max(1000),
});

export const verifyGuardianSchema = z.object({
  studentId: z.string().trim().min(1),
  guardianUserId: z.string().trim().nullable().optional(),
  fullName: z.string().trim().min(2).max(140),
  email: z.string().trim().email().toLowerCase(),
  phone: z.string().trim().min(7).max(30),
  relationshipType: z.string().trim().min(2).max(60),
  isPrimaryGuardian: z.boolean().default(true),
  isEmergencyContact: z.boolean().default(true),
  isResponsiblePayer: z.boolean().default(false),
  verificationStatus: z.enum(["pending", "verified", "revoked"]).default("verified"),
  notes: z.string().trim().max(1000).optional().default(""),
});

export const updateOnboardingTaskSchema = z.object({
  taskKey: z.enum(ONBOARDING_TASK_KEYS),
  completed: z.boolean(),
  notes: z.string().trim().min(5, "Explicit administrative reason is required (min 5 characters)").max(1000),
});

export const initiateDocumentUploadSchema = z.object({
  applicationId: z.string().trim().min(1),
  studentId: z.string().trim().nullable().optional(),
  documentType: z.enum(ADMISSION_DOCUMENT_TYPES),
  fileName: z.string().trim().min(1).max(200),
  mimeType: z.string().trim().min(3).max(120),
  fileSizeBytes: z.number().int().positive(),
  replacesDocumentId: z.string().trim().nullable().optional(),
});

export const completeDocumentUploadSchema = z.object({
  documentId: z.string().trim().min(1),
});

export const abortDocumentUploadSchema = z.object({
  documentId: z.string().trim().min(1),
  reason: z.string().trim().max(300).optional().default("Upload aborted or timed out"),
});

export const studentOnboardingSelfActionSchema = z.object({
  taskKey: z.enum(["student_profile_completed", "initial_orientation_completed"]),
  acknowledgedPolicy: z.boolean().optional().default(false),
  notes: z.string().trim().max(500).optional().default(""),
});
