import { z } from "zod";
import {
  OFFICIAL_ACADEMIC_LEVEL_IDS,
  type AcademicLevelId,
} from "./models";
import {
  COMPETENCY_DOMAIN_TYPES,
  type CompetencyDomainType,
} from "./academic-models";

// =============================================================================
// Phase 16.1 — Academic Quality Assurance & Student Learning Excellence Models
// =============================================================================

export const ACADEMIC_RISK_LEVELS = [
  "low",
  "moderate",
  "high",
  "insufficient_data",
] as const;
export type AcademicRiskLevel = (typeof ACADEMIC_RISK_LEVELS)[number];

export const LEARNING_GOAL_ORIGINS = [
  "student_personal",
  "teacher_assigned",
  "academic_leadership",
] as const;
export type LearningGoalOrigin = (typeof LEARNING_GOAL_ORIGINS)[number];

export const LEARNING_GOAL_STATUSES = [
  "active",
  "in_progress",
  "achieved",
  "archived",
] as const;
export type LearningGoalStatus = (typeof LEARNING_GOAL_STATUSES)[number];

export const INTERVENTION_STATUSES = [
  "open",
  "in_progress",
  "monitoring",
  "resolved",
  "closed",
] as const;
export type InterventionStatus = (typeof INTERVENTION_STATUSES)[number];

export const RISK_SIGNAL_CODES = [
  "below_passing_average",
  "declining_grade_trend",
  "low_attendance_warning",
  "critical_attendance_drop",
  "consecutive_unexcused_absences",
  "overdue_or_missing_assessments",
  "stalled_required_competencies",
  "advisory_low_practice_logs",
] as const;
export type RiskSignalCode = (typeof RISK_SIGNAL_CODES)[number];

// -----------------------------------------------------------------------------
// 1. Institutional Academic Quality Policy (`institutionConfig/academicQualityPolicy`)
// -----------------------------------------------------------------------------

export interface AcademicQualityPolicyDocument {
  id: "academicQualityPolicy";
  /** Used only when GradingPolicyDocument is unavailable; never silently overrides an existing policy. */
  passingGradeFallback: number;
  /** Grade trend drop (percentage points between recent and prior published results) triggering advisory warning. */
  gradeDeclineAlertDeltaPct: number;
  /** Attendance % below this triggers moderate warning (strictly > highRisk). */
  attendanceWarningThresholdPct: number;
  /** Attendance % below this triggers high-risk signal (strictly < warning). */
  attendanceHighRiskThresholdPct: number;
  /** Consecutive unexcused absences triggering a risk signal. */
  consecutiveAbsencesRiskThreshold: number;
  /** Active overdue/unsubmitted assessments triggering a risk signal. */
  overdueAssignmentsRiskThreshold: number;
  /** Minimum published evaluation sample size required before teacher variance alerts may fire. */
  minSampleSizeForConsistency: number;
  /** Delta (percentage points) from equivalent cohort mean to flag evaluation variance. */
  evaluationVarianceAlertDeltaPct: number;
  /** Percentage of evaluated students below target to flag a recurring difficulty area. */
  recurringDifficultyThresholdPct: number;
  updatedAt: string;
  updatedByUid: string | null;
}

export const DEFAULT_ACADEMIC_QUALITY_POLICY: AcademicQualityPolicyDocument = {
  id: "academicQualityPolicy",
  passingGradeFallback: 70,
  gradeDeclineAlertDeltaPct: 12,
  attendanceWarningThresholdPct: 80,
  attendanceHighRiskThresholdPct: 65,
  consecutiveAbsencesRiskThreshold: 3,
  overdueAssignmentsRiskThreshold: 2,
  minSampleSizeForConsistency: 5,
  evaluationVarianceAlertDeltaPct: 15,
  recurringDifficultyThresholdPct: 40,
  updatedAt: "",
  updatedByUid: null,
};

export const updateAcademicQualityPolicySchema = z
  .object({
    passingGradeFallback: z.number().min(50).max(95),
    gradeDeclineAlertDeltaPct: z.number().min(5).max(50),
    attendanceWarningThresholdPct: z.number().min(50).max(100),
    attendanceHighRiskThresholdPct: z.number().min(20).max(95),
    consecutiveAbsencesRiskThreshold: z.number().int().min(1).max(20),
    overdueAssignmentsRiskThreshold: z.number().int().min(1).max(20),
    minSampleSizeForConsistency: z.number().int().min(3).max(100),
    evaluationVarianceAlertDeltaPct: z.number().min(5).max(50),
    recurringDifficultyThresholdPct: z.number().min(15).max(90),
  })
  .refine(
    (d) => d.attendanceHighRiskThresholdPct < d.attendanceWarningThresholdPct,
    {
      message:
        "High-risk attendance threshold must be strictly lower than warning attendance threshold",
      path: ["attendanceHighRiskThresholdPct"],
    }
  );

// -----------------------------------------------------------------------------
// 2. Student Learning Goals (`studentLearningGoals`)
// -----------------------------------------------------------------------------

export interface GoalVerificationEntry {
  verifiedByUid: string;
  verifiedByRole: string;
  verifiedAt: string;
  previousStatus: LearningGoalStatus;
  newStatus: LearningGoalStatus;
  verificationNotes: string;
}

export interface StudentLearningGoalDocument {
  id: string;
  studentId: string;
  programId: string;
  academicLevelId: AcademicLevelId;
  subjectId: string | null;
  competencyId: string | null;
  domainType: CompetencyDomainType;
  /** Strictly separates student-created personal goals from teacher-assigned or leadership goals. */
  origin: LearningGoalOrigin;
  title: string;
  description: string;
  targetDate: string | null; // YYYY-MM-DD
  status: LearningGoalStatus;
  /** Student-visible guidance (never private internal staff notes). */
  publicGuidance: string;
  createdByUid: string;
  createdByRole: string;
  /** Teacher or academic leadership UID who formally verified achievement (null if self-marked or unverified). */
  verifiedByUid: string | null;
  verifiedAt: string | null;
  verificationHistory: GoalVerificationEntry[];
  achievedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;

export const createStudentLearningGoalSchema = z.object({
  studentId: z.string().trim().min(1),
  programId: z.string().trim().min(1),
  academicLevelId: z.enum(OFFICIAL_ACADEMIC_LEVEL_IDS),
  subjectId: z.string().trim().min(1).nullable().optional().default(null),
  competencyId: z.string().trim().min(1).nullable().optional().default(null),
  domainType: z.enum(COMPETENCY_DOMAIN_TYPES).default("integrated"),
  origin: z.enum(LEARNING_GOAL_ORIGINS),
  title: z.string().trim().min(3).max(160),
  description: z.string().trim().max(2000).optional().default(""),
  targetDate: z
    .string()
    .regex(isoDateRegex, "targetDate must be YYYY-MM-DD")
    .nullable()
    .optional()
    .default(null),
  publicGuidance: z.string().trim().max(2000).optional().default(""),
});

export const updateStudentLearningGoalSchema = z.object({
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
});

// -----------------------------------------------------------------------------
// 3. Academic Interventions (`academicInterventions`)
// -----------------------------------------------------------------------------

export interface AcademicInterventionDocument {
  id: string;
  studentId: string;
  programId: string;
  academicLevelId: AcademicLevelId;
  classGroupId: string | null;
  /** Risk level recorded when human staff explicitly opened the intervention. */
  riskLevelAtOpen: Extract<AcademicRiskLevel, "moderate" | "high">;
  /** Real observed signals at opening (never fabricated). */
  triggerSignals: RiskSignalCode[];
  actionPlan: string;
  assignedToUid: string;
  followUpDate: string | null; // YYYY-MM-DD
  status: InterventionStatus;
  outcomeSummary: string;
  /** Strictly confidential academic leadership / assigned teacher notes; NEVER exposed to students or parents. */
  internalNotes: string;
  openedByUid: string;
  resolvedByUid: string | null;
  resolvedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export const createAcademicInterventionSchema = z.object({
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
});

export const updateAcademicInterventionSchema = z.object({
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
});
