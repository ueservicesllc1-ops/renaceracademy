import { z } from "zod";
import {
  OFFICIAL_ACADEMIC_LEVEL_IDS,
  type AcademicLevelId,
} from "@/lib/db/models";
import {
  COMPETENCY_DOMAIN_TYPES,
  type CompetencyDomainType,
} from "@/lib/db/academic-models";
import {
  INTERVENTION_STATUSES,
  LEARNING_GOAL_STATUSES,
  RISK_SIGNAL_CODES,
  type AcademicInterventionDocument,
  type AcademicQualityPolicyDocument,
  type InterventionStatus,
  type LearningGoalOrigin,
  type LearningGoalStatus,
  type StudentLearningGoalDocument,
} from "@/lib/db/academic-quality-models";
import type { AssessmentResultDocument } from "@/lib/db/assessment-models";

// =============================================================================
// Phase 16.2 — Explicit Audience-Safe DTO Projections & Strict Request Schemas
// =============================================================================

export interface StudentLearningGoalDTO {
  id: string;
  programId: string;
  academicLevelId: AcademicLevelId;
  subjectId: string | null;
  competencyId: string | null;
  domainType: CompetencyDomainType;
  origin: LearningGoalOrigin;
  title: string;
  description: string;
  targetDate: string | null;
  status: LearningGoalStatus;
  publicGuidance: string;
  isTeacherVerified: boolean;
  verifiedAt: string | null;
  achievedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface StaffLearningGoalDTO extends StudentLearningGoalDTO {
  studentId: string;
  createdByUid: string;
  createdByRole: string;
  verifiedByUid: string | null;
  verificationHistory: StudentLearningGoalDocument["verificationHistory"];
}

export interface TeacherInterventionDTO {
  id: string;
  studentId: string;
  programId: string;
  academicLevelId: AcademicLevelId;
  classGroupId: string | null;
  riskLevelAtOpen: AcademicInterventionDocument["riskLevelAtOpen"];
  triggerSignals: AcademicInterventionDocument["triggerSignals"];
  actionPlan: string;
  assignedToUid: string;
  followUpDate: string | null;
  status: InterventionStatus;
  outcomeSummary: string;
  openedByUid: string;
  resolvedByUid: string | null;
  resolvedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface LeadershipInterventionDTO extends TeacherInterventionDTO {
  /** Confidential notes — strictly limited to academic leadership with quality:interventions:manage. */
  internalNotes: string;
}

export interface StudentPublishedFeedbackDTO {
  assessmentId: string;
  subjectId: string;
  percentageScore: number;
  performanceLabel: string;
  passed: boolean;
  publicFeedback: string;
  evaluatedAt: string;
  publishedAt: string | null;
}

/**
 * Projects a learning goal for students or verified parents.
 * Never returns raw Firestore documents or internal staff attribution details.
 */
export function projectLearningGoalForStudentOrParent(
  goal: StudentLearningGoalDocument
): StudentLearningGoalDTO {
  return {
    id: goal.id,
    programId: goal.programId,
    academicLevelId: goal.academicLevelId,
    subjectId: goal.subjectId,
    competencyId: goal.competencyId,
    domainType: goal.domainType,
    origin: goal.origin,
    title: goal.title,
    description: goal.description,
    targetDate: goal.targetDate,
    status: goal.status,
    publicGuidance: goal.publicGuidance,
    isTeacherVerified: Boolean(goal.verifiedByUid),
    verifiedAt: goal.verifiedAt,
    achievedAt: goal.achievedAt,
    createdAt: goal.createdAt,
    updatedAt: goal.updatedAt,
  };
}

export function projectLearningGoalForStaff(
  goal: StudentLearningGoalDocument
): StaffLearningGoalDTO {
  return {
    ...projectLearningGoalForStudentOrParent(goal),
    studentId: goal.studentId,
    createdByUid: goal.createdByUid,
    createdByRole: goal.createdByRole,
    verifiedByUid: goal.verifiedByUid,
    verificationHistory: goal.verificationHistory,
  };
}

/**
 * Projects an intervention for an assigned teacher — explicitly STRIPS `internalNotes`.
 */
export function projectInterventionForTeacher(
  doc: AcademicInterventionDocument
): TeacherInterventionDTO {
  return {
    id: doc.id,
    studentId: doc.studentId,
    programId: doc.programId,
    academicLevelId: doc.academicLevelId,
    classGroupId: doc.classGroupId,
    riskLevelAtOpen: doc.riskLevelAtOpen,
    triggerSignals: doc.triggerSignals,
    actionPlan: doc.actionPlan,
    assignedToUid: doc.assignedToUid,
    followUpDate: doc.followUpDate,
    status: doc.status,
    outcomeSummary: doc.outcomeSummary,
    openedByUid: doc.openedByUid,
    resolvedByUid: doc.resolvedByUid,
    resolvedAt: doc.resolvedAt,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

export function projectInterventionForLeadership(
  doc: AcademicInterventionDocument
): LeadershipInterventionDTO {
  return {
    ...projectInterventionForTeacher(doc),
    internalNotes: doc.internalNotes,
  };
}

/**
 * Projects ONLY published assessment results for students, strictly stripping
 * `privateTeacherNotes` and rejecting draft evaluations.
 */
export function projectPublishedFeedbackForStudent(
  results: AssessmentResultDocument[]
): StudentPublishedFeedbackDTO[] {
  return results
    .filter((r) => r.status === "published")
    .map((r) => ({
      assessmentId: r.assessmentId,
      subjectId: r.subjectId,
      percentageScore: r.percentageScore,
      performanceLabel: r.performanceLabel,
      passed: r.passed,
      publicFeedback: r.publicFeedback,
      evaluatedAt: r.evaluatedAt,
      publishedAt: r.publishedAt,
    }));
}

// =============================================================================
// Strict API Input Validation Schemas (Mass-Assignment Protection)
// =============================================================================

const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;

/** Student self-creation: strictly personal goals only; rejects origin/studentId/verifier injection. */
export const studentCreatePersonalGoalSchema = z
  .object({
    programId: z.string().trim().min(1),
    academicLevelId: z.enum(OFFICIAL_ACADEMIC_LEVEL_IDS),
    subjectId: z.string().trim().min(1).nullable().optional().default(null),
    competencyId: z.string().trim().min(1).nullable().optional().default(null),
    domainType: z.enum(COMPETENCY_DOMAIN_TYPES).default("integrated"),
    title: z.string().trim().min(3).max(160),
    description: z.string().trim().max(2000).optional().default(""),
    targetDate: z
      .string()
      .regex(isoDateRegex, "targetDate must be YYYY-MM-DD")
      .nullable()
      .optional()
      .default(null),
  })
  .strict();

/** Student self-update: only permitted fields on own personal goals; cannot verify or alter origin. */
export const studentUpdatePersonalGoalSchema = z
  .object({
    goalId: z.string().trim().min(1),
    title: z.string().trim().min(3).max(160).optional(),
    description: z.string().trim().max(2000).optional(),
    targetDate: z
      .string()
      .regex(isoDateRegex, "targetDate must be YYYY-MM-DD")
      .nullable()
      .optional(),
    status: z.enum(["active", "in_progress", "archived"]).optional(),
  })
  .strict();

export const teacherCreateLearningGoalSchema = z
  .object({
    studentId: z.string().trim().min(1),
    programId: z.string().trim().min(1),
    academicLevelId: z.enum(OFFICIAL_ACADEMIC_LEVEL_IDS),
    subjectId: z.string().trim().min(1).nullable().optional().default(null),
    competencyId: z.string().trim().min(1).nullable().optional().default(null),
    domainType: z.enum(COMPETENCY_DOMAIN_TYPES).default("integrated"),
    title: z.string().trim().min(3).max(160),
    description: z.string().trim().max(2000).optional().default(""),
    targetDate: z
      .string()
      .regex(isoDateRegex, "targetDate must be YYYY-MM-DD")
      .nullable()
      .optional()
      .default(null),
    publicGuidance: z.string().trim().max(2000).optional().default(""),
  })
  .strict();

export const teacherUpdateLearningGoalSchema = z
  .object({
    goalId: z.string().trim().min(1),
    title: z.string().trim().min(3).max(160).optional(),
    description: z.string().trim().max(2000).optional(),
    targetDate: z
      .string()
      .regex(isoDateRegex, "targetDate must be YYYY-MM-DD")
      .nullable()
      .optional(),
    status: z.enum(LEARNING_GOAL_STATUSES).optional(),
    publicGuidance: z.string().trim().max(2000).optional(),
    verificationNotes: z.string().trim().max(1000).optional(),
  })
  .strict();

export const createInterventionApiSchema = z
  .object({
    studentId: z.string().trim().min(1),
    programId: z.string().trim().min(1),
    academicLevelId: z.enum(OFFICIAL_ACADEMIC_LEVEL_IDS),
    classGroupId: z.string().trim().min(1).nullable().optional().default(null),
    riskLevelAtOpen: z.enum(["moderate", "high"]),
    triggerSignals: z.array(z.enum(RISK_SIGNAL_CODES)).min(1),
    actionPlan: z.string().trim().min(10).max(3000),
    assignedToUid: z.string().trim().min(1),
    followUpDate: z
      .string()
      .regex(isoDateRegex, "followUpDate must be YYYY-MM-DD")
      .nullable()
      .optional()
      .default(null),
    internalNotes: z.string().trim().max(3000).optional().default(""),
  })
  .strict();

export const updateInterventionApiSchema = z
  .object({
    interventionId: z.string().trim().min(1),
    actionPlan: z.string().trim().min(10).max(3000).optional(),
    assignedToUid: z.string().trim().min(1).optional(),
    followUpDate: z
      .string()
      .regex(isoDateRegex, "followUpDate must be YYYY-MM-DD")
      .nullable()
      .optional(),
    status: z.enum(INTERVENTION_STATUSES).optional(),
    outcomeSummary: z.string().trim().max(3000).optional(),
    internalNotes: z.string().trim().max(3000).optional(),
  })
  .strict();

/** Teacher-scoped intervention update: cannot reassign or edit confidential leadership internalNotes. */
export const teacherUpdateInterventionApiSchema = z
  .object({
    interventionId: z.string().trim().min(1),
    status: z.enum(["in_progress", "monitoring"]).optional(),
    followUpDate: z
      .string()
      .regex(isoDateRegex, "followUpDate must be YYYY-MM-DD")
      .nullable()
      .optional(),
    outcomeSummary: z.string().trim().max(3000).optional(),
  })
  .strict();

export const partialAcademicQualityPolicySchema = z
  .object({
    passingGradeFallback: z.number().min(50).max(95).optional(),
    gradeDeclineAlertDeltaPct: z.number().min(5).max(50).optional(),
    attendanceWarningThresholdPct: z.number().min(50).max(100).optional(),
    attendanceHighRiskThresholdPct: z.number().min(20).max(95).optional(),
    consecutiveAbsencesRiskThreshold: z.number().int().min(1).max(20).optional(),
    overdueAssignmentsRiskThreshold: z.number().int().min(1).max(20).optional(),
    minSampleSizeForConsistency: z.number().int().min(3).max(100).optional(),
    evaluationVarianceAlertDeltaPct: z.number().min(5).max(50).optional(),
    recurringDifficultyThresholdPct: z.number().min(15).max(90).optional(),
  })
  .strict();

export type PartialAcademicQualityPolicyPatch = z.infer<
  typeof partialAcademicQualityPolicySchema
>;

export function mergeAcademicQualityPolicy(
  current: AcademicQualityPolicyDocument,
  patch: PartialAcademicQualityPolicyPatch
): Omit<AcademicQualityPolicyDocument, "id" | "updatedAt" | "updatedByUid"> {
  return {
    passingGradeFallback:
      patch.passingGradeFallback ?? current.passingGradeFallback,
    gradeDeclineAlertDeltaPct:
      patch.gradeDeclineAlertDeltaPct ?? current.gradeDeclineAlertDeltaPct,
    attendanceWarningThresholdPct:
      patch.attendanceWarningThresholdPct ??
      current.attendanceWarningThresholdPct,
    attendanceHighRiskThresholdPct:
      patch.attendanceHighRiskThresholdPct ??
      current.attendanceHighRiskThresholdPct,
    consecutiveAbsencesRiskThreshold:
      patch.consecutiveAbsencesRiskThreshold ??
      current.consecutiveAbsencesRiskThreshold,
    overdueAssignmentsRiskThreshold:
      patch.overdueAssignmentsRiskThreshold ??
      current.overdueAssignmentsRiskThreshold,
    minSampleSizeForConsistency:
      patch.minSampleSizeForConsistency ?? current.minSampleSizeForConsistency,
    evaluationVarianceAlertDeltaPct:
      patch.evaluationVarianceAlertDeltaPct ??
      current.evaluationVarianceAlertDeltaPct,
    recurringDifficultyThresholdPct:
      patch.recurringDifficultyThresholdPct ??
      current.recurringDifficultyThresholdPct,
  };
}

export function clampPaginationLimit(
  raw: string | number | null | undefined,
  defaultLimit = 25,
  maxLimit = 100
): number {
  const num = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(num) || num <= 0) return defaultLimit;
  return Math.min(Math.floor(num), maxLimit);
}
