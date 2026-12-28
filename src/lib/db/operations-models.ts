import { z } from "zod";
import {
  MODALITIES,
  OFFICIAL_ACADEMIC_LEVEL_IDS,
  type AcademicLevelId,
  type Modality,
} from "./models";

export const CLASS_GROUP_STATUSES = [
  "draft",
  "open",
  "active",
  "full",
  "completed",
  "cancelled",
] as const;
export type ClassGroupStatus = (typeof CLASS_GROUP_STATUSES)[number];

export const CLASS_ASSIGNMENT_STATUSES = [
  "active",
  "removed",
  "transferred",
  "completed",
] as const;
export type ClassAssignmentStatus = (typeof CLASS_ASSIGNMENT_STATUSES)[number];

export const CLASS_SESSION_STATUSES = [
  "scheduled",
  "confirmed",
  "completed",
  "cancelled",
  "rescheduled",
  "no_show",
] as const;
export type ClassSessionStatus = (typeof CLASS_SESSION_STATUSES)[number];

export const ATTENDANCE_STATUSES = [
  "present",
  "absent",
  "late",
  "excused",
] as const;
export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number];

export const DAYS_OF_WEEK = [0, 1, 2, 3, 4, 5, 6] as const;
export type DayOfWeek = (typeof DAYS_OF_WEEK)[number];

export const DAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

// -----------------------------------------------------------------------------
// Phase 06 Firestore Document Interfaces
// -----------------------------------------------------------------------------

export interface ClassGroupDocument {
  id: string;
  code: string;
  name: string;
  programId: string;
  academicLevelId: AcademicLevelId;
  academicPeriodId: string;
  teacherId: string;
  curriculumId: string;
  modality: Modality;
  maxCapacity: number;
  currentEnrolledCount: number;
  waitlistEnabled?: boolean;
  status: ClassGroupStatus;
  administrativeDescription: string;
  createdAt: string;
  updatedAt: string;
}

export interface ClassAssignmentDocument {
  id: string;
  classGroupId: string;
  studentId: string;
  enrollmentId: string;
  programId: string;
  academicLevelId: AcademicLevelId;
  academicPeriodId: string;
  status: ClassAssignmentStatus;
  assignedAt: string;
  assignedByUid: string;
  removedAt: string | null;
  removalReason: string | null;
  transferredToClassGroupId: string | null;
  updatedAt: string;
}

export interface ClassroomDocument {
  id: string;
  name: string;
  location: string;
  description: string;
  maxCapacity: number;
  equipment: string[];
  accessibilityNotes: string;
  isVirtual: boolean;
  status: "active" | "inactive";
  createdAt: string;
  updatedAt: string;
}

export interface ScheduleDocument {
  id: string;
  classGroupId: string;
  teacherId: string;
  programId: string;
  dayOfWeek: DayOfWeek;
  startTime: string; // HH:mm in institutional timezone
  endTime: string; // HH:mm in institutional timezone
  timeZone: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  modality: Modality;
  classroomId: string | null;
  onlineMeetingUrl: string | null;
  status: "active" | "inactive" | "cancelled";
  createdAt: string;
  updatedAt: string;
}

export interface ClassSessionDocument {
  id: string; // Deterministic: `${scheduleId}_${scheduledDate}` for recurring sessions
  classGroupId: string;
  scheduleId: string | null;
  teacherId: string;
  programId: string;
  curriculumId: string;
  lessonId: string | null;
  scheduledDate: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  timeZone: string;
  startUtc: string; // ISO UTC timestamp
  endUtc: string; // ISO UTC timestamp
  modality: Modality;
  classroomId: string | null;
  onlineMeetingUrl: string | null;
  status: ClassSessionStatus;
  sessionType?: "regular" | "makeup" | "workshop" | "recital_rehearsal";
  substituteTeacherId?: string | null;
  substituteAssignedByUid?: string | null;
  cancellationReason?: string;
  assignedHomework?: string;
  studentObservations?: Record<string, string>;
  executionRecordedAt?: string | null;
  executionRecordedByUid?: string | null;
  attendanceCompleted?: boolean;
  deliveryStatus: "not_started" | "partial" | "completed";
  contentCovered: string;
  recommendedPractice: string;
  teacherNotes: string;
  administrativeNotes: string;
  createdAt: string;
  updatedAt: string;
}

export interface AttendanceDocument {
  id: string; // Deterministic: `${sessionId}_${studentId}`
  sessionId: string;
  classGroupId: string;
  studentId: string;
  programId: string;
  teacherId: string;
  scheduledDate: string;
  status: AttendanceStatus;
  recordedByUid: string;
  recordedAt: string;
  reason: string;
  administrativeNote: string;
  updatedAt: string;
}

export interface NotificationDocument {
  id: string;
  recipientUid: string;
  type:
    | "class.student_assigned"
    | "class.student_transferred"
    | "schedule.changed"
    | "session.cancelled"
    | "session.rescheduled"
    | "teacher.assignment_changed"
    | "assessment.assigned"
    | "submission.received"
    | "submission.returned"
    | "assessment.evaluated"
    | "grade.published"
    | "feedback.available"
    | "competency.achieved"
    | "progression.decided"
    | "course.published"
    | "course.module_available"
    | "course.lesson_published"
    | "course.content_updated"
    | "course.completed"
    | "invoice.issued"
    | "payment.due_soon"
    | "invoice.overdue"
    | "payment.received"
    | "payment.rejected"
    | "zelle.verified"
    | "refund.processed"
    | "scholarship.awarded";
  title: string;
  message: string;
  relatedEntityType: string;
  relatedEntityId: string;
  read: boolean;
  deliveryChannel: "in_app_firestore";
  createdAt: string;
}

// -----------------------------------------------------------------------------
// Phase 06 Zod Validation Schemas
// -----------------------------------------------------------------------------

const timeRegex = /^([01]\d|2[0-3]):[0-5]\d$/;
const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

export const createClassGroupSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2)
    .max(32)
    .regex(/^[A-Z0-9-]+$/, "Class code must be uppercase alphanumeric with hyphens"),
  name: z.string().trim().min(3).max(160),
  programId: z.string().trim().min(1),
  academicLevelId: z.enum(OFFICIAL_ACADEMIC_LEVEL_IDS),
  academicPeriodId: z.string().trim().min(1),
  teacherId: z.string().trim().min(1),
  curriculumId: z.string().trim().min(1),
  modality: z.enum(MODALITIES).default("in_person"),
  maxCapacity: z.number().int().min(1).max(100),
  status: z.enum(CLASS_GROUP_STATUSES).default("draft"),
  administrativeDescription: z.string().trim().max(1500).optional().default(""),
});

export const updateClassGroupSchema = z.object({
  name: z.string().trim().min(3).max(160).optional(),
  teacherId: z.string().trim().min(1).optional(),
  curriculumId: z.string().trim().min(1).optional(),
  modality: z.enum(MODALITIES).optional(),
  maxCapacity: z.number().int().min(1).max(100).optional(),
  status: z.enum(CLASS_GROUP_STATUSES).optional(),
  administrativeDescription: z.string().trim().max(1500).optional(),
});

export const assignStudentToClassSchema = z.object({
  studentId: z.string().trim().min(1),
  enrollmentId: z.string().trim().min(1),
});

export const removeOrTransferStudentSchema = z.object({
  assignmentId: z.string().trim().min(1),
  action: z.enum(["remove", "transfer"]),
  reason: z.string().trim().min(3, "A reason is required").max(500),
  targetClassGroupId: z.string().trim().optional(),
});

export const createClassroomSchema = z.object({
  name: z.string().trim().min(2).max(120),
  location: z.string().trim().min(1).max(160),
  description: z.string().trim().max(1000).optional().default(""),
  maxCapacity: z.number().int().min(1).max(200),
  equipment: z.array(z.string().trim().min(1)).default([]),
  accessibilityNotes: z.string().trim().max(500).optional().default(""),
  isVirtual: z.boolean().default(false),
  status: z.enum(["active", "inactive"]).default("active"),
});

export const updateClassroomSchema = createClassroomSchema.partial();

export const createScheduleSchema = z
  .object({
    classGroupId: z.string().trim().min(1),
    dayOfWeek: z.number().int().min(0).max(6),
    startTime: z.string().regex(timeRegex, "Start time must be HH:mm"),
    endTime: z.string().regex(timeRegex, "End time must be HH:mm"),
    timeZone: z.string().trim().min(2).max(60).optional(),
    startDate: z.string().regex(dateRegex, "Start date must be YYYY-MM-DD"),
    endDate: z.string().regex(dateRegex, "End date must be YYYY-MM-DD"),
    modality: z.enum(MODALITIES),
    classroomId: z.string().trim().nullable().optional(),
    onlineMeetingUrl: z.string().trim().url().nullable().optional(),
  })
  .refine((d) => d.endTime > d.startTime, {
    message: "End time must be after start time",
    path: ["endTime"],
  })
  .refine((d) => d.endDate >= d.startDate, {
    message: "End date must be on or after start date",
    path: ["endDate"],
  })
  .refine(
    (d) => d.modality === "online" || Boolean(d.classroomId),
    {
      message: "In-person and hybrid schedules require a classroom",
      path: ["classroomId"],
    }
  );

export const generateSessionsSchema = z
  .object({
    scheduleId: z.string().trim().min(1),
    rangeStart: z.string().regex(dateRegex),
    rangeEnd: z.string().regex(dateRegex),
  })
  .refine((d) => d.rangeEnd >= d.rangeStart, {
    message: "rangeEnd must be on or after rangeStart",
    path: ["rangeEnd"],
  });

export const updateClassSessionSchema = z.object({
  status: z.enum(CLASS_SESSION_STATUSES).optional(),
  lessonId: z.string().trim().nullable().optional(),
  scheduledDate: z.string().regex(dateRegex).optional(),
  startTime: z.string().regex(timeRegex).optional(),
  endTime: z.string().regex(timeRegex).optional(),
  deliveryStatus: z.enum(["not_started", "partial", "completed"]).optional(),
  contentCovered: z.string().trim().max(3000).optional(),
  recommendedPractice: z.string().trim().max(2000).optional(),
  teacherNotes: z.string().trim().max(3000).optional(),
  administrativeNotes: z.string().trim().max(2000).optional(),
});

export const recordAttendanceSchema = z.object({
  sessionId: z.string().trim().min(1),
  entries: z
    .array(
      z.object({
        studentId: z.string().trim().min(1),
        status: z.enum(ATTENDANCE_STATUSES),
        reason: z.string().trim().max(500).optional().default(""),
        administrativeNote: z.string().trim().max(500).optional().default(""),
      })
    )
    .min(1),
});
