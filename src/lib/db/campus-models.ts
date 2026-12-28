import { z } from "zod";
import {
  OFFICIAL_ACADEMIC_LEVEL_IDS,
  type AcademicLevelId,
} from "./models";
import {
  RESOURCE_VISIBILITIES,
  type ResourceVisibility,
} from "./academic-models";
import { COURSE_STATUSES, type CourseStatus } from "./lms-models";

export const CAMPUS_MEDIA_SCOPES = [
  "course_lesson",
  "backing_track",
  "resource_library",
  "assignment_submission",
  "quiz_prompt",
] as const;
export type CampusMediaScope = (typeof CAMPUS_MEDIA_SCOPES)[number];

export const CAMPUS_MEDIA_UPLOAD_STATUSES = [
  "pending_upload",
  "uploaded",
  "upload_failed",
  "abandoned",
] as const;
export type CampusMediaUploadStatus =
  (typeof CAMPUS_MEDIA_UPLOAD_STATUSES)[number];

export const QUIZ_TYPES = [
  "quiz",
  "written_exam",
  "ear_training",
  "music_reading",
] as const;
export type QuizType = (typeof QUIZ_TYPES)[number];

export const QUIZ_QUESTION_TYPES = [
  "multiple_choice",
  "true_false",
  "short_answer",
] as const;
export type QuizQuestionType = (typeof QUIZ_QUESTION_TYPES)[number];

/**
 * Extensible architecture blueprint for future live virtual classes.
 * Video conferencing is intentionally NOT implemented in Phase 13.
 */
export interface LiveSessionBlueprint {
  providerType: "none" | "external_url" | "future_webrtc" | "future_livekit";
  scheduledStartUtc: string | null;
  durationMinutes: number | null;
  externalJoinUrl?: string | null;
  recordingMediaAssetId: string | null;
}

// -----------------------------------------------------------------------------
// Phase 13 Firestore Document Interfaces
// -----------------------------------------------------------------------------

export interface MediaAssetDocument {
  id: string;
  scope: CampusMediaScope;
  ownerId: string; // courseId, assessmentId, resourceId, or quizId
  programId: string;
  academicLevelId: AcademicLevelId | null;
  title: string;
  fileName: string;
  safeFileName: string;
  mimeType: string;
  fileSizeBytes: number;
  verifiedSizeBytes: number | null;
  storageKey: string; // Private B2 key — NEVER exposed to browser
  uploadStatus: CampusMediaUploadStatus;
  uploadExpiresAt: string | null;
  etag: string | null;
  visibility: ResourceVisibility;
  uploadedByUid: string;
  createdAt: string;
  updatedAt: string;
}

export interface CourseUnitDocument {
  id: string;
  courseId: string;
  moduleId: string;
  title: string;
  description: string;
  order: number;
  learningObjectives: string[];
  prerequisiteUnitId: string | null;
  status: CourseStatus;
  createdAt: string;
  updatedAt: string;
}

export interface QuizQuestion {
  id: string;
  prompt: string;
  questionType: QuizQuestionType;
  mediaAssetId: string | null; // Optional audio/sheet-music prompt
  options: string[];
  correctOptionIndex: number | null; // Stripped server-side before sending to students
  points: number;
  explanation: string;
}

export interface CourseQuizDocument {
  id: string;
  courseId: string;
  moduleId: string | null;
  lessonId: string | null;
  programId: string;
  academicLevelId: AcademicLevelId;
  title: string;
  description: string;
  quizType: QuizType;
  questions: QuizQuestion[];
  totalPoints: number;
  passingPercentage: number;
  maxAttempts: number;
  timeLimitMinutes: number | null;
  status: CourseStatus;
  createdByUid: string;
  createdAt: string;
  updatedAt: string;
}

export interface QuizAttemptAnswer {
  questionId: string;
  selectedOptionIndex: number | null;
  textAnswer: string;
}

export interface QuizAttemptDocument {
  id: string;
  quizId: string;
  courseId: string;
  studentId: string;
  attemptNumber: number;
  answers: QuizAttemptAnswer[];
  autoGradedPoints: number;
  manualGradedPoints: number;
  totalPoints: number;
  percentageScore: number;
  passed: boolean;
  requiresManualGrading: boolean;
  status: "submitted" | "graded";
  teacherFeedback: string;
  gradedByUid: string | null;
  gradedAt: string | null;
  submittedAt: string;
  updatedAt: string;
}

// -----------------------------------------------------------------------------
// Phase 13 Zod Validation Schemas
// -----------------------------------------------------------------------------

export const initiateCampusMediaUploadSchema = z.object({
  scope: z.enum(CAMPUS_MEDIA_SCOPES),
  ownerId: z.string().trim().min(1),
  programId: z.string().trim().min(1),
  academicLevelId: z.enum(OFFICIAL_ACADEMIC_LEVEL_IDS).nullable().optional().default(null),
  title: z.string().trim().min(2).max(160),
  fileName: z.string().trim().min(1).max(200),
  mimeType: z.string().trim().min(3).max(120),
  fileSizeBytes: z.number().int().positive(),
  visibility: z.enum(RESOURCE_VISIBILITIES).default("enrolled_students"),
});

export const completeCampusMediaUploadSchema = z.object({
  mediaAssetId: z.string().trim().min(1),
});

export const saveCourseUnitSchema = z.object({
  id: z.string().trim().optional(),
  moduleId: z.string().trim().min(1),
  title: z.string().trim().min(2).max(160),
  description: z.string().trim().max(2000).optional().default(""),
  order: z.number().int().min(1).max(200),
  learningObjectives: z.array(z.string().trim().min(1)).default([]),
  prerequisiteUnitId: z.string().trim().nullable().optional().default(null),
  status: z.enum(COURSE_STATUSES).default("draft"),
});

export const quizQuestionSchema = z
  .object({
    id: z.string().trim().min(1),
    prompt: z.string().trim().min(3).max(1000),
    questionType: z.enum(QUIZ_QUESTION_TYPES),
    mediaAssetId: z.string().trim().nullable().optional().default(null),
    options: z.array(z.string().trim().min(1)).default([]),
    correctOptionIndex: z.number().int().min(0).nullable().optional().default(null),
    points: z.number().positive().max(100),
    explanation: z.string().trim().max(1000).optional().default(""),
  })
  .refine(
    (q) =>
      q.questionType === "short_answer" ||
      (q.options.length >= 2 &&
        q.correctOptionIndex !== null &&
        q.correctOptionIndex >= 0 &&
        q.correctOptionIndex < q.options.length),
    {
      message: "Objective questions require at least 2 options and a valid correctOptionIndex",
    }
  );

export const saveCourseQuizSchema = z.object({
  id: z.string().trim().optional(),
  moduleId: z.string().trim().nullable().optional().default(null),
  lessonId: z.string().trim().nullable().optional().default(null),
  title: z.string().trim().min(3).max(160),
  description: z.string().trim().max(2000).optional().default(""),
  quizType: z.enum(QUIZ_TYPES).default("quiz"),
  questions: z.array(quizQuestionSchema).min(1, "Quiz must have at least 1 question"),
  passingPercentage: z.number().min(1).max(100).default(70),
  maxAttempts: z.number().int().min(1).max(20).default(3),
  timeLimitMinutes: z.number().int().min(1).max(240).nullable().optional().default(null),
  status: z.enum(COURSE_STATUSES).default("draft"),
});

export const submitQuizAttemptSchema = z.object({
  answers: z
    .array(
      z.object({
        questionId: z.string().trim().min(1),
        selectedOptionIndex: z.number().int().min(0).nullable().optional().default(null),
        textAnswer: z.string().trim().max(4000).optional().default(""),
      })
    )
    .min(1),
});

export const gradeQuizAttemptSchema = z.object({
  attemptId: z.string().trim().min(1),
  manualGradedPoints: z.number().min(0).max(1000),
  teacherFeedback: z.string().trim().min(2).max(2000),
});
