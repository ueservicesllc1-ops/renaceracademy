import { z } from "zod";
import {
  MODALITIES,
  OFFICIAL_ACADEMIC_LEVEL_IDS,
  type AcademicLevelId,
  type Modality,
} from "./models";

export const COURSE_STATUSES = ["draft", "published", "archived"] as const;
export type CourseStatus = (typeof COURSE_STATUSES)[number];

export const COURSE_ACCESS_POLICIES = [
  "assigned_students",
  "program_enrolled",
  "class_assigned",
  "explicitly_authorized",
] as const;
export type CourseAccessPolicy = (typeof COURSE_ACCESS_POLICIES)[number];

export const COURSE_LESSON_TYPES = [
  "video",
  "audio",
  "sheet_music_pdf",
  "reading",
  "practical_exercise",
  "assessment_activity",
] as const;
export type CourseLessonType = (typeof COURSE_LESSON_TYPES)[number];

export const LESSON_COMPLETION_METHODS = [
  "student_confirm",
  "activity_completed",
  "teacher_confirmed",
] as const;
export type LessonCompletionMethod = (typeof LESSON_COMPLETION_METHODS)[number];

export const COURSE_ACCESS_REQUEST_STATUSES = [
  "pending",
  "approved",
  "rejected",
] as const;
export type CourseAccessRequestStatus =
  (typeof COURSE_ACCESS_REQUEST_STATUSES)[number];

// -----------------------------------------------------------------------------
// Phase 08 Firestore Document Interfaces
// -----------------------------------------------------------------------------

export interface DigitalCourseDocument {
  id: string;
  code: string;
  title: { es: string; en: string };
  description: { es: string; en: string };
  imageUrl: string | null;
  programId: string;
  academicLevelId: AcademicLevelId;
  academicPeriodId?: string | null;
  curriculumVersionId: string | null;
  subjectIds: string[];
  instructorId: string | null;
  allowInstructorDrafting?: boolean;
  unlockMode?: "open" | "sequential";
  tags?: string[];
  language: "es" | "en" | "bilingual";
  modality: Modality;
  estimatedDurationHours: number;
  accessPolicy: CourseAccessPolicy;
  allowedClassGroupIds: string[];
  enrollmentRequirements: string;
  status: CourseStatus;
  publishedVersionNumber: number;
  publishedAt: string | null;
  createdByUid: string;
  createdAt: string;
  updatedAt: string;
}

export interface CourseModuleDocument {
  id: string;
  courseId: string;
  title: string;
  description: string;
  order: number;
  learningObjectives: string[];
  estimatedDurationMinutes: number;
  status: CourseStatus;
  createdAt: string;
  updatedAt: string;
}

export interface CourseLessonDocument {
  id: string;
  courseId: string;
  moduleId: string;
  unitId?: string | null;
  academicLessonId: string | null; // Optional reference to existing Phase 05 LessonDocument
  title: string;
  description: string;
  lessonType: CourseLessonType;
  videoStorageKey: string | null;
  audioStorageKey: string | null;
  backingTrackMediaAssetId?: string | null;
  mediaAssetId?: string | null;
  downloadableMediaIds?: string[];
  pdfResourceId: string | null;
  resourceIds: string[];
  linkedAssessmentId: string | null; // Optional reference to Phase 07 AssessmentDocument
  linkedQuizId?: string | null;
  prerequisiteLessonIds?: string[];
  liveSessionBlueprint?: {
    providerType: "none" | "external_url" | "future_webrtc" | "future_livekit";
    scheduledStartUtc: string | null;
    durationMinutes: number | null;
    recordingMediaAssetId: string | null;
  } | null;
  textContent: string;
  practicalExercises: string[];
  learningObjectives: string[];
  estimatedDurationMinutes: number;
  requiredForCompletion: boolean;
  order: number;
  status: CourseStatus;
  createdAt: string;
  updatedAt: string;
}

export interface CourseAccessAssignmentDocument {
  id: string; // Deterministic `${courseId}_${studentId}`
  courseId: string;
  studentId: string;
  grantedByUid: string;
  status: "active" | "revoked";
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface CourseAccessRequestDocument {
  id: string;
  courseId: string;
  studentId: string;
  reason: string;
  status: CourseAccessRequestStatus;
  reviewedByUid: string | null;
  reviewNotes: string;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface StudentCourseProgressDocument {
  id: string; // Deterministic `${courseId}_${studentId}`
  courseId: string;
  studentId: string;
  startedAt: string;
  completedAt: string | null;
  isCompleted: boolean;
  completionPercentage: number;
  completedRequiredLessonsCount: number;
  totalRequiredLessonsCount: number;
  lastLessonId: string | null;
  lastActivityAt: string;
  courseVersionAtStart: number;
  updatedAt: string;
}

export interface StudentLessonProgressDocument {
  id: string; // Deterministic `${courseId}_${lessonId}_${studentId}`
  courseId: string;
  moduleId: string;
  lessonId: string;
  studentId: string;
  openedAt: string;
  completed: boolean;
  completedAt: string | null;
  completionMethod: LessonCompletionMethod | null;
  playbackPositionSeconds: number;
  lastActivityAt: string;
  updatedAt: string;
}

export interface CourseActivityEventDocument {
  id: string;
  courseId: string;
  lessonId: string | null;
  studentId: string;
  eventType:
    | "course_started"
    | "lesson_opened"
    | "playback_saved"
    | "lesson_completed"
    | "course_completed";
  metadata: Record<string, unknown>;
  createdAt: string;
}

// -----------------------------------------------------------------------------
// Phase 08 Zod Validation Schemas
// -----------------------------------------------------------------------------

export const createCourseSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2)
    .max(32)
    .regex(/^[A-Z0-9-]+$/, "Course code must be uppercase alphanumeric with hyphens"),
  titleEs: z.string().trim().min(3).max(160),
  titleEn: z.string().trim().min(3).max(160),
  descriptionEs: z.string().trim().max(2500).optional().default(""),
  descriptionEn: z.string().trim().max(2500).optional().default(""),
  imageUrl: z.string().trim().max(400).nullable().optional(),
  programId: z.string().trim().min(1),
  academicLevelId: z.enum(OFFICIAL_ACADEMIC_LEVEL_IDS),
  curriculumVersionId: z.string().trim().nullable().optional(),
  subjectIds: z.array(z.string().trim().min(1)).default([]),
  instructorId: z.string().trim().nullable().optional(),
  language: z.enum(["es", "en", "bilingual"]).default("es"),
  modality: z.enum(MODALITIES).default("online"),
  estimatedDurationHours: z.number().positive().max(500).default(12),
  accessPolicy: z.enum(COURSE_ACCESS_POLICIES).default("program_enrolled"),
  allowedClassGroupIds: z.array(z.string().trim().min(1)).default([]),
  enrollmentRequirements: z.string().trim().max(1500).optional().default(""),
});

export const updateCourseSchema = createCourseSchema.partial().extend({
  status: z.enum(COURSE_STATUSES).optional(),
});

export const createCourseModuleSchema = z.object({
  title: z.string().trim().min(2).max(160),
  description: z.string().trim().max(2000).optional().default(""),
  order: z.number().int().min(1).max(200),
  learningObjectives: z.array(z.string().trim().min(1)).default([]),
  estimatedDurationMinutes: z.number().int().min(5).max(1200).default(60),
  status: z.enum(COURSE_STATUSES).default("draft"),
});

export const createCourseLessonSchema = z.object({
  moduleId: z.string().trim().min(1),
  academicLessonId: z.string().trim().nullable().optional(),
  title: z.string().trim().min(2).max(180),
  description: z.string().trim().max(2000).optional().default(""),
  lessonType: z.enum(COURSE_LESSON_TYPES).default("video"),
  videoStorageKey: z.string().trim().max(400).nullable().optional(),
  audioStorageKey: z.string().trim().max(400).nullable().optional(),
  pdfResourceId: z.string().trim().nullable().optional(),
  resourceIds: z.array(z.string().trim().min(1)).default([]),
  linkedAssessmentId: z.string().trim().nullable().optional(),
  textContent: z.string().trim().max(10000).optional().default(""),
  practicalExercises: z.array(z.string().trim().min(1)).default([]),
  learningObjectives: z.array(z.string().trim().min(1)).default([]),
  estimatedDurationMinutes: z.number().int().min(1).max(300).default(30),
  requiredForCompletion: z.boolean().default(true),
  order: z.number().int().min(1).max(300),
  status: z.enum(COURSE_STATUSES).default("draft"),
});

export const updateLessonProgressSchema = z.object({
  action: z.enum(["open", "save_playback", "complete"]),
  playbackPositionSeconds: z.number().min(0).max(86400).optional(),
  completionMethod: z.enum(LESSON_COMPLETION_METHODS).optional(),
});

export const createCourseAccessRequestSchema = z.object({
  courseId: z.string().trim().min(1),
  reason: z.string().trim().min(5).max(1000),
});

export const decideCourseAccessRequestSchema = z.object({
  requestId: z.string().trim().min(1),
  decision: z.enum(["approved", "rejected"]),
  reviewNotes: z.string().trim().max(1000).optional().default(""),
});

export const grantCourseAccessSchema = z.object({
  studentId: z.string().trim().min(1),
  status: z.enum(["active", "revoked"]).default("active"),
  notes: z.string().trim().max(500).optional().default(""),
});
