import { z } from "zod";
import {
  OFFICIAL_ACADEMIC_LEVEL_IDS,
  type AcademicLevelId,
} from "./models";

export const ACADEMIC_PERIOD_STATUSES = [
  "draft",
  "scheduled",
  "active",
  "completed",
  "cancelled",
] as const;
export type AcademicPeriodStatus = (typeof ACADEMIC_PERIOD_STATUSES)[number];

export const CURRICULUM_STATUSES = ["draft", "published", "archived"] as const;
export type CurriculumStatus = (typeof CURRICULUM_STATUSES)[number];

export const COMPETENCY_CATEGORIES = [
  "technical",
  "musical",
  "theoretical",
  "performance",
] as const;
export type CompetencyCategory = (typeof COMPETENCY_CATEGORIES)[number];

export const RESOURCE_TYPES = [
  "pdf",
  "sheet_music",
  "audio",
  "video",
  "image",
  "exercise",
  "reference",
  "external_link",
] as const;
export type ResourceType = (typeof RESOURCE_TYPES)[number];

export const RESOURCE_VISIBILITIES = [
  "public",
  "authenticated_students",
  "enrolled_students",
  "assigned_teachers",
  "administrators",
] as const;
export type ResourceVisibility = (typeof RESOURCE_VISIBILITIES)[number];

// -----------------------------------------------------------------------------
// Phase 05 Document Interfaces
// -----------------------------------------------------------------------------

export interface AcademicPeriodDocument {
  id: string;
  code: string;
  name: string;
  startDate: string;
  endDate: string;
  registrationStartDate: string | null;
  registrationEndDate: string | null;
  status: AcademicPeriodStatus;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface CurriculumDocument {
  id: string;
  code: string;
  title: string;
  programId: string;
  academicLevelId: AcademicLevelId;
  academicPeriodId: string | null;
  status: CurriculumStatus;
  currentVersionNumber: number;
  publishedVersionId: string | null;
  subjectIds: string[];
  learningObjectives: string[];
  competencies: string[];
  requiredMaterials: string[];
  evaluationCriteria: string;
  createdAt: string;
  updatedAt: string;
}

export interface CurriculumVersionDocument {
  id: string;
  curriculumId: string;
  versionNumber: number;
  publishedByUid: string;
  publishedAt: string;
  changeSummary: string;
  snapshot: {
    code: string;
    title: string;
    programId: string;
    academicLevelId: AcademicLevelId;
    subjectIds: string[];
    learningObjectives: string[];
    competencies: string[];
    requiredMaterials: string[];
    evaluationCriteria: string;
  };
}

export interface SubjectDocument {
  id: string;
  code: string;
  name: { es: string; en: string };
  description: string;
  programId: string;
  academicLevelId: AcademicLevelId;
  isTransversalTheory: boolean;
  required: boolean;
  estimatedDurationHours: number;
  recommendedPrerequisites: string[];
  learningObjectives: string[];
  status: "active" | "inactive";
  createdAt: string;
  updatedAt: string;
}

export interface UnitDocument {
  id: string;
  curriculumId: string;
  subjectId: string;
  order: number;
  title: string;
  description: string;
  learningObjectives: string[];
  estimatedDurationHours: number;
  requiredMaterials: string[];
  practicalActivities: string[];
  evaluationCriteria: string;
  createdAt: string;
  updatedAt: string;
}

export interface TopicDocument {
  id: string;
  unitId: string;
  subjectId: string;
  order: number;
  title: string;
  description: string;
  theoreticalContent: string;
  practicalContent: string;
  requiredSkills: string[];
  associatedMediaIds: string[];
  suggestedExercises: string[];
  createdAt: string;
  updatedAt: string;
}

export interface LessonDocument {
  id: string;
  title: string;
  programId: string;
  academicLevelId: AcademicLevelId;
  curriculumId: string;
  subjectId: string;
  unitId: string;
  topicId: string;
  learningObjectives: string[];
  requiredPreviousKnowledge: string;
  theoreticalExplanation: string;
  practicalDemonstration: string;
  exercises: string[];
  requiredMaterials: string[];
  suggestedDurationMinutes: number;
  evaluationMethod: string;
  homeworkAssignment: string;
  resourceIds: string[];
  status: "draft" | "published" | "archived";
  createdAt: string;
  updatedAt: string;
}

export const COMPETENCY_DOMAIN_TYPES = [
  "theoretical",
  "practical",
  "integrated",
] as const;
export type CompetencyDomainType = (typeof COMPETENCY_DOMAIN_TYPES)[number];

export const COMPETENCY_TARGET_STATES = [
  "beginning",
  "developing",
  "competent",
  "proficient",
  "mastered",
] as const;
export type CompetencyTargetState = (typeof COMPETENCY_TARGET_STATES)[number];

export interface CompetencyDocument {
  id: string;
  programId: string;
  academicLevelId: AcademicLevelId;
  subjectId?: string | null;
  domainType?: CompetencyDomainType;
  targetAchievementState?: CompetencyTargetState;
  category: CompetencyCategory;
  title: string;
  description: string;
  measurableCriteria: string;
  status: "active" | "inactive";
  createdAt: string;
  updatedAt: string;
}

export interface AcademicResourceDocument {
  id: string;
  title: string;
  description: string;
  resourceType: ResourceType;
  programId: string;
  academicLevelId: AcademicLevelId;
  subjectId: string | null;
  unitId: string | null;
  lessonId: string | null;
  language: "es" | "en" | "bilingual";
  visibility: ResourceVisibility;
  storageProvider: "backblaze_b2" | "external_link";
  storageKey: string | null;
  externalUrl: string | null;
  authorUid: string;
  createdAt: string;
  updatedAt: string;
}

// -----------------------------------------------------------------------------
// Phase 05 Zod Validation Schemas
// -----------------------------------------------------------------------------

const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;

export const createAcademicPeriodSchema = z
  .object({
    code: z
      .string()
      .trim()
      .min(2)
      .max(30)
      .regex(/^[A-Z0-9-]+$/, "Use uppercase letters, numbers, and hyphens"),
    name: z.string().trim().min(2).max(120),
    startDate: z.string().regex(isoDateRegex, "Start date must be YYYY-MM-DD"),
    endDate: z.string().regex(isoDateRegex, "End date must be YYYY-MM-DD"),
    registrationStartDate: z
      .string()
      .regex(isoDateRegex)
      .optional()
      .nullable(),
    registrationEndDate: z
      .string()
      .regex(isoDateRegex)
      .optional()
      .nullable(),
    status: z.enum(ACADEMIC_PERIOD_STATUSES).default("draft"),
    notes: z.string().trim().max(1000).optional().default(""),
  })
  .refine((d) => d.endDate > d.startDate, {
    message: "End date must be after start date",
    path: ["endDate"],
  })
  .refine(
    (d) =>
      !d.registrationStartDate ||
      !d.registrationEndDate ||
      d.registrationEndDate >= d.registrationStartDate,
    {
      message: "Registration end date must be on or after registration start date",
      path: ["registrationEndDate"],
    }
  );

export const updateAcademicPeriodSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    startDate: z.string().regex(isoDateRegex).optional(),
    endDate: z.string().regex(isoDateRegex).optional(),
    registrationStartDate: z.string().regex(isoDateRegex).nullable().optional(),
    registrationEndDate: z.string().regex(isoDateRegex).nullable().optional(),
    status: z.enum(ACADEMIC_PERIOD_STATUSES).optional(),
    notes: z.string().trim().max(1000).optional(),
  })
  .refine(
    (d) => !d.startDate || !d.endDate || d.endDate > d.startDate,
    { message: "End date must be after start date", path: ["endDate"] }
  );

export const createCurriculumSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2)
    .max(32)
    .regex(/^[A-Z0-9-]+$/, "Curriculum code must be uppercase alphanumeric with hyphens"),
  title: z.string().trim().min(3).max(160),
  programId: z.string().trim().min(1, "Academic program is required"),
  academicLevelId: z.enum(OFFICIAL_ACADEMIC_LEVEL_IDS),
  academicPeriodId: z.string().trim().nullable().optional(),
  subjectIds: z.array(z.string().trim().min(1)).default([]),
  learningObjectives: z.array(z.string().trim().min(1)).default([]),
  competencies: z.array(z.string().trim().min(1)).default([]),
  requiredMaterials: z.array(z.string().trim().min(1)).default([]),
  evaluationCriteria: z.string().trim().max(2000).optional().default(""),
});

export const updateCurriculumSchema = z.object({
  title: z.string().trim().min(3).max(160).optional(),
  academicPeriodId: z.string().trim().nullable().optional(),
  subjectIds: z.array(z.string().trim().min(1)).optional(),
  learningObjectives: z.array(z.string().trim().min(1)).optional(),
  competencies: z.array(z.string().trim().min(1)).optional(),
  requiredMaterials: z.array(z.string().trim().min(1)).optional(),
  evaluationCriteria: z.string().trim().max(2000).optional(),
});

export const publishCurriculumSchema = z.object({
  action: z.enum(["publish", "archive"]),
  changeSummary: z.string().trim().min(3).max(500).optional().default("Published new curriculum version"),
});

export const createSubjectSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2)
    .max(24)
    .regex(/^[A-Z0-9-]+$/),
  nameEs: z.string().trim().min(2).max(120),
  nameEn: z.string().trim().min(2).max(120),
  description: z.string().trim().max(1500).optional().default(""),
  programId: z.string().trim().min(1, "Associated program is required"),
  academicLevelId: z.enum(OFFICIAL_ACADEMIC_LEVEL_IDS),
  isTransversalTheory: z.boolean().default(false),
  required: z.boolean().default(true),
  estimatedDurationHours: z.number().min(1).max(500).default(12),
  recommendedPrerequisites: z.array(z.string().trim().min(1)).default([]),
  learningObjectives: z.array(z.string().trim().min(1)).default([]),
  status: z.enum(["active", "inactive"]).default("active"),
});

export const updateSubjectSchema = z.object({
  nameEs: z.string().trim().min(2).max(120).optional(),
  nameEn: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().max(1500).optional(),
  isTransversalTheory: z.boolean().optional(),
  required: z.boolean().optional(),
  estimatedDurationHours: z.number().min(1).max(500).optional(),
  recommendedPrerequisites: z.array(z.string().trim().min(1)).optional(),
  learningObjectives: z.array(z.string().trim().min(1)).optional(),
  status: z.enum(["active", "inactive"]).optional(),
});

export const createUnitSchema = z.object({
  curriculumId: z.string().trim().min(1),
  subjectId: z.string().trim().min(1),
  order: z.number().int().min(1).max(200),
  title: z.string().trim().min(2).max(160),
  description: z.string().trim().max(1500).optional().default(""),
  learningObjectives: z.array(z.string().trim().min(1)).default([]),
  estimatedDurationHours: z.number().min(1).max(200).default(4),
  requiredMaterials: z.array(z.string().trim().min(1)).default([]),
  practicalActivities: z.array(z.string().trim().min(1)).default([]),
  evaluationCriteria: z.string().trim().max(1000).optional().default(""),
});

export const createTopicSchema = z.object({
  unitId: z.string().trim().min(1),
  subjectId: z.string().trim().min(1),
  order: z.number().int().min(1).max(200),
  title: z.string().trim().min(2).max(160),
  description: z.string().trim().max(1500).optional().default(""),
  theoreticalContent: z.string().trim().max(4000).optional().default(""),
  practicalContent: z.string().trim().max(4000).optional().default(""),
  requiredSkills: z.array(z.string().trim().min(1)).default([]),
  associatedMediaIds: z.array(z.string().trim().min(1)).default([]),
  suggestedExercises: z.array(z.string().trim().min(1)).default([]),
});

export const reorderItemsSchema = z.object({
  entity: z.enum(["unit", "topic"]),
  orderedIds: z.array(z.string().min(1)).min(1),
});

export const createLessonSchema = z.object({
  title: z.string().trim().min(3).max(180),
  programId: z.string().trim().min(1),
  academicLevelId: z.enum(OFFICIAL_ACADEMIC_LEVEL_IDS),
  curriculumId: z.string().trim().min(1),
  subjectId: z.string().trim().min(1),
  unitId: z.string().trim().min(1),
  topicId: z.string().trim().min(1),
  learningObjectives: z.array(z.string().trim().min(1)).default([]),
  requiredPreviousKnowledge: z.string().trim().max(1000).optional().default(""),
  theoreticalExplanation: z.string().trim().max(5000).optional().default(""),
  practicalDemonstration: z.string().trim().max(5000).optional().default(""),
  exercises: z.array(z.string().trim().min(1)).default([]),
  requiredMaterials: z.array(z.string().trim().min(1)).default([]),
  suggestedDurationMinutes: z.number().int().min(10).max(240).default(45),
  evaluationMethod: z.string().trim().max(1000).optional().default(""),
  homeworkAssignment: z.string().trim().max(2000).optional().default(""),
  resourceIds: z.array(z.string().trim().min(1)).default([]),
  status: z.enum(["draft", "published", "archived"]).default("draft"),
});

export const updateLessonSchema = createLessonSchema.partial();

export const createCompetencySchema = z.object({
  programId: z.string().trim().min(1),
  academicLevelId: z.enum(OFFICIAL_ACADEMIC_LEVEL_IDS),
  subjectId: z.string().trim().min(1).nullable().optional(),
  domainType: z.enum(COMPETENCY_DOMAIN_TYPES).optional(),
  targetAchievementState: z.enum(COMPETENCY_TARGET_STATES).optional(),
  category: z.enum(COMPETENCY_CATEGORIES),
  title: z.string().trim().min(3).max(160),
  description: z.string().trim().max(1000).optional().default(""),
  measurableCriteria: z.string().trim().min(3).max(1000),
});

export const createAcademicResourceSchema = z
  .object({
    title: z.string().trim().min(2).max(160),
    description: z.string().trim().max(1500).optional().default(""),
    resourceType: z.enum(RESOURCE_TYPES),
    programId: z.string().trim().min(1),
    academicLevelId: z.enum(OFFICIAL_ACADEMIC_LEVEL_IDS),
    subjectId: z.string().trim().nullable().optional(),
    unitId: z.string().trim().nullable().optional(),
    lessonId: z.string().trim().nullable().optional(),
    language: z.enum(["es", "en", "bilingual"]).default("es"),
    visibility: z.enum(RESOURCE_VISIBILITIES).default("enrolled_students"),
    storageProvider: z
      .enum(["backblaze_b2", "external_link"])
      .default("backblaze_b2"),
    storageKey: z.string().trim().max(400).nullable().optional(),
    externalUrl: z.string().trim().url().nullable().optional(),
  })
  .refine(
    (d) =>
      d.storageProvider !== "external_link" ||
      Boolean(d.externalUrl && d.externalUrl.startsWith("https://")),
    {
      message: "External resources must provide a valid HTTPS URL",
      path: ["externalUrl"],
    }
  );
