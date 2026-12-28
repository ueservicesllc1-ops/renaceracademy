import { z } from "zod";
import {
  OFFICIAL_ACADEMIC_LEVEL_IDS,
  type AcademicLevelId,
} from "./models";

export const ASSESSMENT_TYPES = [
  "practical_instrument",
  "written_exam",
  "music_reading",
  "rhythm_timing",
  "ear_training",
  "vocal_technique",
  "performance",
  "music_production_project",
  "homework_assignment",
  "final_evaluation",
] as const;
export type AssessmentType = (typeof ASSESSMENT_TYPES)[number];

export const ASSESSMENT_STATUSES = [
  "draft",
  "published",
  "open",
  "closed",
  "completed",
  "archived",
] as const;
export type AssessmentStatus = (typeof ASSESSMENT_STATUSES)[number];

export const SUBMISSION_TYPES = [
  "written_response",
  "external_url",
  "file_reference",
  "audio_reference",
  "video_reference",
  "in_class_practical",
] as const;
export type SubmissionType = (typeof SUBMISSION_TYPES)[number];

export const SUBMISSION_STATUSES = [
  "not_started",
  "submitted",
  "late",
  "under_review",
  "evaluated",
  "returned_for_revision",
] as const;
export type SubmissionStatus = (typeof SUBMISSION_STATUSES)[number];

export const RUBRIC_PERFORMANCE_LEVELS = [
  "beginning",
  "developing",
  "competent",
  "proficient",
  "excellent",
] as const;
export type RubricPerformanceLevel = (typeof RUBRIC_PERFORMANCE_LEVELS)[number];

export const COMPETENCY_ACHIEVEMENT_STATES = [
  "not_assessed",
  "beginning",
  "developing",
  "competent",
  "proficient",
  "mastered",
] as const;
export type CompetencyAchievementState =
  (typeof COMPETENCY_ACHIEVEMENT_STATES)[number];

export const PROGRESSION_STATUSES = [
  "not_eligible",
  "eligible_for_review",
  "under_review",
  "approved",
  "rejected",
] as const;
export type ProgressionStatus = (typeof PROGRESSION_STATUSES)[number];

// -----------------------------------------------------------------------------
// Configurable Institutional Grading Policy
// -----------------------------------------------------------------------------

export interface GradingScaleBand {
  label: string;
  minScore: number;
  maxScore: number;
}

export interface GradingPolicyDocument {
  id: string;
  scaleBands: GradingScaleBand[];
  passingThreshold: number;
  decimalPrecision: number;
  displayFormat: "numeric" | "descriptive" | "both";
  allowIncompleteWeightedGrade: boolean;
  updatedAt: string;
  updatedByUid: string | null;
}

// -----------------------------------------------------------------------------
// Phase 07 Firestore Document Interfaces
// -----------------------------------------------------------------------------

export interface AssessmentDocument {
  id: string;
  title: string;
  description: string;
  assessmentType: AssessmentType;
  programId: string;
  academicLevelId: AcademicLevelId;
  curriculumVersionId: string | null;
  subjectId: string;
  unitId: string | null;
  topicId: string | null;
  classGroupId: string | null;
  teacherId: string | null;
  competencyIds: string[];
  evaluationInstructions: string;
  maxScore: number;
  passingScore: number;
  weight: number;
  assessmentDate: string; // YYYY-MM-DD
  submissionDeadline: string | null; // ISO or YYYY-MM-DD
  status: AssessmentStatus;
  isInstitutionalTemplate: boolean;
  createdByUid: string;
  createdAt: string;
  updatedAt: string;
}

export interface RubricCriterion {
  id: string;
  name: string;
  description: string;
  maxPoints: number;
  weight: number; // Percentage weight across rubric criteria (sum = 100)
  performanceLevels: Record<RubricPerformanceLevel, string>;
  evaluationGuidance: string;
}

export interface AssessmentRubricDocument {
  id: string; // Same as assessmentId for 1:1 active rubric
  assessmentId: string;
  programId: string;
  criteria: RubricCriterion[];
  totalMaxPoints: number;
  totalWeight: number;
  updatedByUid: string;
  createdAt: string;
  updatedAt: string;
}

export interface SubmissionRevisionEntry {
  revisionNumber: number;
  submissionType: SubmissionType;
  writtenResponse: string;
  externalUrl: string | null;
  storageKey: string | null;
  mediaAssetId?: string | null;
  uploadVerified?: boolean;
  fileName: string | null;
  submittedAt: string;
  statusAtSubmission: "submitted" | "late";
}

export interface AssessmentSubmissionDocument {
  id: string; // Deterministic `${assessmentId}_${studentId}`
  assessmentId: string;
  studentId: string;
  classGroupId: string | null;
  submissionType: SubmissionType;
  writtenResponse: string;
  externalUrl: string | null;
  storageKey: string | null;
  mediaAssetId?: string | null;
  uploadVerified?: boolean;
  fileName: string | null;
  status: SubmissionStatus;
  revisionCount: number;
  history: SubmissionRevisionEntry[];
  returnReason: string | null;
  submittedAt: string | null;
  updatedAt: string;
}

export interface RubricCriterionScore {
  criterionId: string;
  pointsAwarded: number;
  performanceLevel: RubricPerformanceLevel;
  comment: string;
}

export interface GradingHistoryEntry {
  versionNumber: number;
  action: "save_draft" | "publish";
  rawScore: number;
  maxScore: number;
  percentageScore: number;
  performanceLabel: string;
  passed: boolean;
  publicFeedback: string;
  evaluatedByUid: string;
  evaluatedAt: string;
}

export interface AssessmentResultDocument {
  id: string; // Deterministic `${assessmentId}_${studentId}`
  assessmentId: string;
  studentId: string;
  programId: string;
  academicLevelId: AcademicLevelId;
  curriculumVersionId: string | null;
  subjectId: string;
  classGroupId: string | null;
  teacherId: string;
  rawScore: number;
  maxScore: number;
  percentageScore: number;
  performanceLabel: string;
  passed: boolean;
  rubricScores: RubricCriterionScore[];
  publicFeedback: string;
  privateTeacherNotes: string; // Never exposed to students or parents
  status: "draft" | "published";
  gradingHistory?: GradingHistoryEntry[];
  evaluatedAt: string;
  publishedAt: string | null;
  publishedByUid: string | null;
  updatedAt: string;
}

export interface GradebookRecordDocument {
  id: string; // Deterministic `${classGroupId}_${studentId}`
  classGroupId: string;
  studentId: string;
  teacherId: string;
  programId: string;
  academicLevelId: AcademicLevelId;
  weightedPercentage: number | null;
  performanceLabel: string | null;
  passed: boolean | null;
  isComplete: boolean;
  completedAssessmentCount: number;
  totalAssessmentCount: number;
  updatedAt: string;
}

export interface StudentCompetencyProgressDocument {
  id: string; // Append-only unique ID to preserve full historical evaluations
  studentId: string;
  programId: string;
  academicLevelId: AcademicLevelId;
  curriculumVersionId: string | null;
  subjectId: string | null;
  competencyId: string;
  teacherId: string;
  assessmentId: string | null;
  state: CompetencyAchievementState;
  evidence: string;
  feedback: string;
  evaluatedAt: string;
  createdAt: string;
}

export interface AcademicProgressSnapshotDocument {
  id: string;
  studentId: string;
  programId: string;
  academicLevelId: AcademicLevelId;
  curriculumVersionId: string | null;
  completedSubjectsCount: number;
  inProgressSubjectsCount: number;
  completedAssessmentsCount: number;
  pendingAssessmentsCount: number;
  averagePercentage: number | null;
  achievedCompetenciesCount: number;
  totalCompetenciesCount: number;
  generatedByUid: string;
  createdAt: string;
}

export interface AcademicProgressionRequestDocument {
  id: string;
  studentId: string;
  programId: string;
  fromAcademicLevelId: AcademicLevelId;
  toAcademicLevelId: AcademicLevelId;
  curriculumVersionId: string | null;
  status: ProgressionStatus;
  eligibilitySummary: {
    requiredSubjectsCompleted: boolean;
    requiredCompetenciesEvaluated: boolean;
    minimumThresholdMet: boolean;
    averagePercentage: number | null;
  };
  recommendationNotes: string;
  requestedByUid: string;
  requestedAt: string;
  decisionNotes: string;
  decidedByUid: string | null;
  decidedAt: string | null;
  updatedAt: string;
}

// -----------------------------------------------------------------------------
// Phase 07 Zod Validation Schemas
// -----------------------------------------------------------------------------

const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

export const createAssessmentSchema = z
  .object({
    title: z.string().trim().min(3).max(160),
    description: z.string().trim().max(2000).optional().default(""),
    assessmentType: z.enum(ASSESSMENT_TYPES),
    programId: z.string().trim().min(1),
    academicLevelId: z.enum(OFFICIAL_ACADEMIC_LEVEL_IDS),
    curriculumVersionId: z.string().trim().nullable().optional(),
    subjectId: z.string().trim().min(1),
    unitId: z.string().trim().nullable().optional(),
    topicId: z.string().trim().nullable().optional(),
    classGroupId: z.string().trim().nullable().optional(),
    teacherId: z.string().trim().nullable().optional(),
    competencyIds: z.array(z.string().trim().min(1)).default([]),
    evaluationInstructions: z.string().trim().max(4000).optional().default(""),
    maxScore: z.number().positive().max(1000).default(100),
    passingScore: z.number().min(0).max(1000).default(70),
    weight: z.number().min(0).max(100).default(20),
    assessmentDate: z.string().regex(dateRegex, "Assessment date must be YYYY-MM-DD"),
    submissionDeadline: z.string().trim().max(40).nullable().optional(),
    status: z.enum(ASSESSMENT_STATUSES).default("draft"),
    isInstitutionalTemplate: z.boolean().default(false),
  })
  .refine((d) => d.passingScore <= d.maxScore, {
    message: "Passing score cannot exceed maximum score",
    path: ["passingScore"],
  });

export const updateAssessmentSchema = z.object({
  title: z.string().trim().min(3).max(160).optional(),
  description: z.string().trim().max(2000).optional(),
  assessmentType: z.enum(ASSESSMENT_TYPES).optional(),
  competencyIds: z.array(z.string().trim().min(1)).optional(),
  evaluationInstructions: z.string().trim().max(4000).optional(),
  maxScore: z.number().positive().max(1000).optional(),
  passingScore: z.number().min(0).max(1000).optional(),
  weight: z.number().min(0).max(100).optional(),
  assessmentDate: z.string().regex(dateRegex).optional(),
  submissionDeadline: z.string().trim().max(40).nullable().optional(),
  status: z.enum(ASSESSMENT_STATUSES).optional(),
});

export const rubricCriterionSchema = z.object({
  id: z.string().trim().min(1).max(60),
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(600).optional().default(""),
  maxPoints: z.number().positive().max(500),
  weight: z.number().positive().max(100),
  performanceLevels: z.object({
    beginning: z.string().trim().max(300).default("Beginning"),
    developing: z.string().trim().max(300).default("Developing"),
    competent: z.string().trim().max(300).default("Competent"),
    proficient: z.string().trim().max(300).default("Proficient"),
    excellent: z.string().trim().max(300).default("Excellent"),
  }),
  evaluationGuidance: z.string().trim().max(600).optional().default(""),
});

export const saveRubricSchema = z.object({
  criteria: z.array(rubricCriterionSchema).min(1, "At least one rubric criterion is required"),
});

export const createSubmissionSchema = z
  .object({
    submissionType: z.enum(SUBMISSION_TYPES),
    writtenResponse: z.string().trim().max(10000).optional().default(""),
    externalUrl: z.string().trim().url().nullable().optional(),
    storageKey: z.string().trim().max(400).nullable().optional(),
    mediaAssetId: z.string().trim().max(120).nullable().optional(),
    fileName: z.string().trim().max(200).nullable().optional(),
  })
  .refine(
    (d) =>
      d.submissionType !== "external_url" ||
      Boolean(d.externalUrl && d.externalUrl.startsWith("https://")),
    {
      message: "External URL submissions must provide a valid HTTPS link",
      path: ["externalUrl"],
    }
  );

export const evaluateSubmissionSchema = z.object({
  studentId: z.string().trim().min(1),
  action: z.enum(["save_draft", "publish", "return_for_revision"]),
  rawScore: z.number().min(0).max(1000).optional(),
  rubricScores: z
    .array(
      z.object({
        criterionId: z.string().trim().min(1),
        pointsAwarded: z.number().min(0).max(500),
        performanceLevel: z.enum(RUBRIC_PERFORMANCE_LEVELS),
        comment: z.string().trim().max(600).optional().default(""),
      })
    )
    .optional()
    .default([]),
  publicFeedback: z.string().trim().max(4000).optional().default(""),
  privateTeacherNotes: z.string().trim().max(4000).optional().default(""),
  returnReason: z.string().trim().max(1000).optional().default(""),
});

export const updateGradingPolicySchema = z.object({
  scaleBands: z
    .array(
      z.object({
        label: z.string().trim().min(2).max(60),
        minScore: z.number().min(0).max(100),
        maxScore: z.number().min(0).max(100),
      })
    )
    .min(2),
  passingThreshold: z.number().min(0).max(100),
  decimalPrecision: z.number().int().min(0).max(2),
  displayFormat: z.enum(["numeric", "descriptive", "both"]),
  allowIncompleteWeightedGrade: z.boolean(),
});

export const recordCompetencyEvaluationSchema = z.object({
  studentId: z.string().trim().min(1),
  programId: z.string().trim().min(1),
  academicLevelId: z.enum(OFFICIAL_ACADEMIC_LEVEL_IDS),
  curriculumVersionId: z.string().trim().nullable().optional(),
  subjectId: z.string().trim().nullable().optional(),
  competencyId: z.string().trim().min(1),
  assessmentId: z.string().trim().nullable().optional(),
  state: z.enum(COMPETENCY_ACHIEVEMENT_STATES),
  evidence: z.string().trim().min(3, "Evaluation evidence is required").max(2000),
  feedback: z.string().trim().max(2000).optional().default(""),
});

export const createProgressionRequestSchema = z
  .object({
    studentId: z.string().trim().min(1),
    programId: z.string().trim().min(1),
    fromAcademicLevelId: z.enum(OFFICIAL_ACADEMIC_LEVEL_IDS),
    toAcademicLevelId: z.enum(OFFICIAL_ACADEMIC_LEVEL_IDS),
    curriculumVersionId: z.string().trim().nullable().optional(),
    recommendationNotes: z.string().trim().min(5).max(2000),
  })
  .refine((d) => d.fromAcademicLevelId !== d.toAcademicLevelId, {
    message: "Target academic level must differ from current academic level",
    path: ["toAcademicLevelId"],
  });

export const decideProgressionRequestSchema = z.object({
  requestId: z.string().trim().min(1),
  decision: z.enum(["under_review", "approved", "rejected"]),
  decisionNotes: z.string().trim().min(3).max(2000),
});
