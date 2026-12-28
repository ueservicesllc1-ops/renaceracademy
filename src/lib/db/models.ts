import { z } from "zod";
import {
  ACCOUNT_STATUSES,
  OFFICIAL_ROLES,
  PUBLIC_REGISTRATION_ROLES,
  type AccountStatus,
  type UserRole,
} from "@/lib/auth/roles";

export const OFFICIAL_DEPARTMENT_IDS = [
  "piano",
  "guitar",
  "bass",
  "drums",
  "singing",
  "music_production",
] as const;

export type DepartmentId = (typeof OFFICIAL_DEPARTMENT_IDS)[number];

export const OFFICIAL_ACADEMIC_LEVEL_IDS = [
  "initiation",
  "beginner",
  "intermediate",
  "advanced",
  "specialization",
] as const;

export type AcademicLevelId = (typeof OFFICIAL_ACADEMIC_LEVEL_IDS)[number];

export const MODALITIES = ["in_person", "online", "hybrid"] as const;
export type Modality = (typeof MODALITIES)[number];

export const PROGRAM_STATUSES = [
  "draft",
  "active",
  "inactive",
  "archived",
] as const;
export type ProgramStatus = (typeof PROGRAM_STATUSES)[number];

export const ADMISSION_STATUSES = [
  "pending_review",
  "approved",
  "rejected",
  "info_required",
] as const;
export type AdmissionStatus = (typeof ADMISSION_STATUSES)[number];

export const ENROLLMENT_STATUSES = [
  "pending",
  "approved",
  "active",
  "completed",
  "withdrawn",
  "cancelled",
] as const;
export type EnrollmentStatus = (typeof ENROLLMENT_STATUSES)[number];

export const PAYMENT_STATUSES = [
  "unpaid",
  "pending_verification",
  "paid",
  "overdue",
  "waived",
] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const AUDIT_ACTIONS = [
  "user.created",
  "user.role_changed",
  "user.status_changed",
  "user.login",
  "student.created",
  "student.updated",
  "student.enrollment_changed",
  "teacher.created",
  "teacher.updated",
  "teacher.assignment_changed",
  "program.created",
  "program.updated",
  "academic_level.updated",
  "academic_period.created",
  "academic_period.updated",
  "curriculum.created",
  "curriculum.updated",
  "curriculum.published",
  "curriculum.archived",
  "subject.created",
  "subject.updated",
  "unit.updated",
  "topic.updated",
  "lesson.created",
  "lesson.updated",
  "competency.created",
  "resource.created",
  "resource.updated",
  "class.created",
  "class.updated",
  "class.student_assigned",
  "class.student_removed",
  "class.student_transferred",
  "classroom.created",
  "classroom.updated",
  "schedule.created",
  "schedule.updated",
  "session.generated",
  "session.updated",
  "attendance.recorded",
  "attendance.corrected",
  "assessment.created",
  "assessment.updated",
  "rubric.saved",
  "submission.created",
  "submission.returned",
  "evaluation.saved",
  "grade.published",
  "grading_policy.updated",
  "competency.evaluated",
  "progression.requested",
  "progression.decided",
  "course.created",
  "course.updated",
  "course.published",
  "course.archived",
  "course.module_saved",
  "course.lesson_saved",
  "course.access_granted",
  "course.access_requested",
  "course.access_decided",
  "course.lesson_completed",
  "tuition_plan.created",
  "tuition_plan.updated",
  "invoice.created",
  "invoice.issued",
  "invoice.voided",
  "payment.confirmed",
  "payment.failed",
  "zelle.submitted",
  "zelle.verified",
  "zelle.rejected",
  "refund.recorded",
  "discount.created",
  "scholarship.created",
  "discount.assigned",
  "billing_schedule.updated",
  "billing_run.executed",
  "finance_settings.updated",
  "announcement.created",
  "announcement.published",
  "announcement.archived",
  "template.saved",
  "notification.dispatched",
  "notification.settings_updated",
  "conversation.created",
  "conversation.archived",
  "admission.submitted",
  "admission.status_changed",
  "admission.decided",
  "admission.document_reviewed",
  "admission.interview_scheduled",
  "admission.audition_recorded",
  "admission.converted_to_enrollment",
  "student.lifecycle_changed",
  "guardian.verified",
  "onboarding.updated",
  "admissions_settings.updated",
  "academic_policy.updated",
  "calendar.event_created",
  "calendar.event_updated",
  "teacher.availability_updated",
  "session.substitute_assigned",
  "session.execution_recorded",
  "class.waitlist_added",
  "class.waitlist_promoted",
  "makeup.requested",
  "makeup.decided",
  "makeup.scheduled",
  "campus.media_uploaded",
  "campus.unit_saved",
  "campus.quiz_saved",
  "campus.quiz_published",
  "campus.quiz_graded",
  "certificate.issued",
  "certificate.revoked",
  "certificate.reissued",
  "certificate.financial_override_approved",
  "certificate_policy.updated",
  "student.profile_self_updated",
  "admission.reviewed",
  "settings.updated",
  "finance.adjustment",
  "academic.record_changed",
  "learning_goal.created",
  "learning_goal.updated",
  "learning_goal.verified",
  "intervention.opened",
  "intervention.updated",
  "intervention.resolved",
  "academic_quality_policy.updated",
  "system.seeded",
] as const;
export type AuditAction = (typeof AUDIT_ACTIONS)[number];

// -----------------------------------------------------------------------------
// Foundational & Phase 04 Firestore Document Interfaces
// -----------------------------------------------------------------------------

export interface UserDocument {
  uid: string;
  fullName: string;
  email: string;
  phone: string | null;
  photoURL: string | null;
  role: UserRole;
  accountStatus: AccountStatus;
  preferredLanguage: "es" | "en";
  emailVerified: boolean;
  mustChangePassword?: boolean;
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string | null;
}

export interface StudentDocument {
  id: string;
  userId: string;
  studentCode: string;
  firstName: string;
  lastName: string;
  fullName: string;
  email: string;
  phone: string | null;
  photoURL: string | null;
  address: string | null;
  preferredLanguage: "es" | "en";
  dateOfBirth: string | null;
  enrollmentStatus: EnrollmentStatus;
  accountStatus: AccountStatus;
  academicProgramIds: string[];
  currentAcademicLevel: AcademicLevelId;
  modality: Modality;
  parentIds: string[];
  assignedTeacherIds: string[];
  notes: string;
  enrollmentDate: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TeacherDocument {
  id: string;
  userId: string;
  teacherCode: string;
  firstName: string;
  lastName: string;
  fullName: string;
  email: string;
  phone: string | null;
  photoURL: string | null;
  specialties: string[];
  biography: string;
  qualifications: string;
  languages: Array<"es" | "en">;
  modality: Modality;
  employmentStatus: "pending" | "active" | "inactive";
  accountStatus: AccountStatus;
  assignedProgramIds: string[];
  assignedStudentIds: string[];
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface ParentDocument {
  id: string;
  userId: string;
  parentCode: string;
  linkedStudentIds: string[];
  relationshipInformation: string;
  createdAt: string;
  updatedAt: string;
}

export interface DepartmentDocument {
  id: DepartmentId;
  name: { es: string; en: string };
  slug: string;
  description: { es: string; en: string };
  status: "active" | "inactive";
  createdAt: string;
  updatedAt: string;
}

export interface AcademicLevelDocument {
  id: AcademicLevelId;
  order: number;
  name: { es: string; en: string };
  description: { es: string; en: string };
  status: "active" | "inactive";
  createdAt: string;
  updatedAt: string;
}

export interface ProgramDocument {
  id: string;
  code: string;
  name: { es: string; en: string };
  slug: string;
  departmentId: DepartmentId;
  description: { es: string; en: string };
  administrativeDescription: string;
  imageUrl: string | null;
  modalityOptions: Modality[];
  ageGroups: Array<"children" | "teenagers" | "adults">;
  academicLevelIds: AcademicLevelId[];
  curriculumId: string | null;
  status: ProgramStatus;
  createdAt: string;
  updatedAt: string;
}

export interface AdmissionDocument {
  id: string;
  applicantName: string;
  guardianName: string | null;
  email: string;
  phone: string | null;
  ageGroup: "child" | "teen" | "adult";
  programId: string;
  modality: Modality;
  preferredLanguage: "es" | "en";
  experienceNotes: string;
  status: AdmissionStatus;
  reviewNotes: string;
  reviewedByUid: string | null;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface EnrollmentDocument {
  id: string;
  studentId: string;
  programId: string;
  academicLevelId: AcademicLevelId;
  modality: Modality;
  enrollmentDate: string;
  academicPeriodId: string | null;
  enrollmentStatus: EnrollmentStatus;
  paymentStatus: PaymentStatus;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface InstitutionalSettingsDocument {
  id: string;
  academyName: string;
  logoReference: string;
  contactEmail: string;
  contactPhone: string;
  address: string;
  defaultLanguage: "es" | "en";
  supportedLanguages: Array<"es" | "en">;
  timeZone: string;
  brandingNotes: string;
  updatedAt: string;
  updatedByUid: string | null;
}

export interface AuditLogDocument {
  id: string;
  action: AuditAction;
  actorUid: string;
  actorRole: UserRole | "system";
  targetCollection: string;
  targetId: string;
  summary: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface PaginationOptions {
  limit?: number;
  startAfterId?: string;
}

// -----------------------------------------------------------------------------
// Input Validation Schemas (Zod)
// -----------------------------------------------------------------------------

export const registerInputSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, "Full name must be at least 2 characters")
      .max(120, "Full name is too long"),
    email: z.string().trim().email("Valid email address is required").toLowerCase(),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .max(128, "Password is too long"),
    confirmPassword: z.string().min(8),
    phone: z
      .string()
      .trim()
      .max(30)
      .optional()
      .transform((val) => (val && val.length > 0 ? val : null)),
    accountType: z.enum(PUBLIC_REGISTRATION_ROLES).default("student"),
    preferredLanguage: z.enum(["es", "en"]).default("es"),
    acceptedTerms: z.literal(true, {
      message: "You must accept the Terms and Privacy Policy",
    }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const registerProfileSyncSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  phone: z.string().trim().max(30).nullable().optional(),
  accountType: z.enum(PUBLIC_REGISTRATION_ROLES).default("student"),
  preferredLanguage: z.enum(["es", "en"]).default("es"),
});

export const loginInputSchema = z.object({
  email: z.string().trim().email("Valid email address is required").toLowerCase(),
  password: z.string().min(1, "Password is required"),
  rememberMe: z.boolean().optional().default(true),
});

export const passwordResetInputSchema = z.object({
  email: z.string().trim().email("Valid email address is required").toLowerCase(),
});

export const roleUpdateSchema = z.object({
  targetUid: z.string().min(1),
  newRole: z.enum(OFFICIAL_ROLES),
});

export const accountStatusUpdateSchema = z.object({
  targetUid: z.string().min(1),
  newStatus: z.enum(ACCOUNT_STATUSES),
});

// Phase 04 Administrative Schemas

export const createStudentSchema = z.object({
  firstName: z.string().trim().min(1, "First name is required").max(80),
  lastName: z.string().trim().min(1, "Last name is required").max(80),
  email: z.string().trim().email("Valid email is required").toLowerCase(),
  phone: z.string().trim().max(30).optional().nullable(),
  dateOfBirth: z.string().trim().max(20).optional().nullable(),
  address: z.string().trim().max(250).optional().nullable(),
  preferredLanguage: z.enum(["es", "en"]).default("es"),
  programId: z.string().trim().min(1, "Academic program is required"),
  academicLevelId: z.enum(OFFICIAL_ACADEMIC_LEVEL_IDS).default("initiation"),
  modality: z.enum(MODALITIES).default("in_person"),
  notes: z.string().trim().max(1000).optional().default(""),
  accountMode: z.enum(["link_existing", "create_invite"]).default("create_invite"),
});

export const updateStudentSchema = z.object({
  firstName: z.string().trim().min(1).max(80).optional(),
  lastName: z.string().trim().min(1).max(80).optional(),
  phone: z.string().trim().max(30).nullable().optional(),
  dateOfBirth: z.string().trim().max(20).nullable().optional(),
  address: z.string().trim().max(250).nullable().optional(),
  preferredLanguage: z.enum(["es", "en"]).optional(),
  academicProgramIds: z.array(z.string().min(1)).optional(),
  currentAcademicLevel: z.enum(OFFICIAL_ACADEMIC_LEVEL_IDS).optional(),
  modality: z.enum(MODALITIES).optional(),
  enrollmentStatus: z.enum(ENROLLMENT_STATUSES).optional(),
  accountStatus: z.enum(ACCOUNT_STATUSES).optional(),
  notes: z.string().trim().max(1500).optional(),
});

export const createTeacherSchema = z.object({
  firstName: z.string().trim().min(1, "First name is required").max(80),
  lastName: z.string().trim().min(1, "Last name is required").max(80),
  email: z.string().trim().email("Valid email is required").toLowerCase(),
  phone: z.string().trim().max(30).optional().nullable(),
  biography: z.string().trim().max(2000).optional().default(""),
  qualifications: z.string().trim().max(1000).optional().default(""),
  specialties: z.array(z.string().trim().min(1)).default([]),
  assignedProgramIds: z
    .array(z.string().trim().min(1))
    .min(1, "Assign at least one academic program"),
  languages: z.array(z.enum(["es", "en"])).min(1).default(["es"]),
  modality: z.enum(MODALITIES).default("hybrid"),
  notes: z.string().trim().max(1000).optional().default(""),
});

export const updateTeacherSchema = z.object({
  firstName: z.string().trim().min(1).max(80).optional(),
  lastName: z.string().trim().min(1).max(80).optional(),
  phone: z.string().trim().max(30).nullable().optional(),
  biography: z.string().trim().max(2000).optional(),
  qualifications: z.string().trim().max(1000).optional(),
  specialties: z.array(z.string().trim().min(1)).optional(),
  assignedProgramIds: z.array(z.string().trim().min(1)).optional(),
  languages: z.array(z.enum(["es", "en"])).min(1).optional(),
  modality: z.enum(MODALITIES).optional(),
  employmentStatus: z.enum(["pending", "active", "inactive"]).optional(),
  accountStatus: z.enum(ACCOUNT_STATUSES).optional(),
  notes: z.string().trim().max(1500).optional(),
});

export const createProgramSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2, "Program code is required")
    .max(24)
    .regex(/^[A-Z0-9-]+$/, "Program code must be uppercase alphanumeric with hyphens"),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(60)
    .regex(/^[a-z0-9-]+$/, "Slug must be lowercase alphanumeric with hyphens"),
  departmentId: z.enum(OFFICIAL_DEPARTMENT_IDS),
  nameEs: z.string().trim().min(2).max(120),
  nameEn: z.string().trim().min(2).max(120),
  descriptionEs: z.string().trim().min(10).max(1000),
  descriptionEn: z.string().trim().min(10).max(1000),
  administrativeDescription: z.string().trim().max(1500).optional().default(""),
  imageUrl: z.string().trim().max(300).optional().nullable(),
  modalityOptions: z.array(z.enum(MODALITIES)).min(1).default(["in_person", "online"]),
  ageGroups: z
    .array(z.enum(["children", "teenagers", "adults"]))
    .min(1)
    .default(["children", "teenagers", "adults"]),
  status: z.enum(PROGRAM_STATUSES).default("draft"),
});

export const updateProgramSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2)
    .max(24)
    .regex(/^[A-Z0-9-]+$/)
    .optional(),
  departmentId: z.enum(OFFICIAL_DEPARTMENT_IDS).optional(),
  nameEs: z.string().trim().min(2).max(120).optional(),
  nameEn: z.string().trim().min(2).max(120).optional(),
  descriptionEs: z.string().trim().min(10).max(1000).optional(),
  descriptionEn: z.string().trim().min(10).max(1000).optional(),
  administrativeDescription: z.string().trim().max(1500).optional(),
  imageUrl: z.string().trim().max(300).nullable().optional(),
  modalityOptions: z.array(z.enum(MODALITIES)).min(1).optional(),
  ageGroups: z.array(z.enum(["children", "teenagers", "adults"])).min(1).optional(),
  status: z.enum(PROGRAM_STATUSES).optional(),
});

export const updateAcademicLevelSchema = z.object({
  order: z.number().int().min(1).max(20).optional(),
  nameEs: z.string().trim().min(2).max(100).optional(),
  nameEn: z.string().trim().min(2).max(100).optional(),
  descriptionEs: z.string().trim().min(5).max(500).optional(),
  descriptionEn: z.string().trim().min(5).max(500).optional(),
  status: z.enum(["active", "inactive"]).optional(),
});

export const updateAdmissionStatusSchema = z.object({
  status: z.enum(ADMISSION_STATUSES),
  reviewNotes: z.string().trim().max(1000).optional().default(""),
});

export const createEnrollmentSchema = z.object({
  studentId: z.string().trim().min(1, "Student is required"),
  programId: z.string().trim().min(1, "Program is required"),
  academicLevelId: z.enum(OFFICIAL_ACADEMIC_LEVEL_IDS),
  modality: z.enum(MODALITIES),
  enrollmentDate: z.string().trim().optional(),
  academicPeriodId: z.string().trim().max(60).optional().nullable(),
  enrollmentStatus: z
    .enum(["pending", "active", "completed", "withdrawn", "cancelled"])
    .default("pending"),
  notes: z.string().trim().max(1000).optional().default(""),
});

export const updateEnrollmentStatusSchema = z.object({
  enrollmentStatus: z.enum([
    "pending",
    "active",
    "completed",
    "withdrawn",
    "cancelled",
  ]),
  academicLevelId: z.enum(OFFICIAL_ACADEMIC_LEVEL_IDS).optional(),
  modality: z.enum(MODALITIES).optional(),
  notes: z.string().trim().max(1000).optional(),
});

export const updateInstitutionalSettingsSchema = z.object({
  academyName: z.string().trim().min(2, "Academy name is required").max(120),
  logoReference: z.string().trim().max(250).optional().default(""),
  contactEmail: z
    .string()
    .trim()
    .refine((v) => v === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), {
      message: "Must be a valid email or empty",
    })
    .optional()
    .default(""),
  contactPhone: z.string().trim().max(40).optional().default(""),
  address: z.string().trim().max(250).optional().default(""),
  defaultLanguage: z.enum(["es", "en"]).default("es"),
  supportedLanguages: z.array(z.enum(["es", "en"])).min(1).default(["es", "en"]),
  timeZone: z.string().trim().min(2).max(60).default("America/New_York"),
  brandingNotes: z.string().trim().max(1000).optional().default(""),
});
