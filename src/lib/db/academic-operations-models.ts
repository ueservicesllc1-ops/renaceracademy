import { z } from "zod";
import {
  ATTENDANCE_STATUSES,
  CLASS_SESSION_STATUSES,
  type AttendanceStatus,
  type ClassSessionStatus,
  type DayOfWeek,
} from "./operations-models";
import type { AcademicLevelId } from "./models";

export const CALENDAR_EVENT_TYPES = [
  "holiday",
  "closure",
  "recital",
  "exam_week",
  "institutional",
] as const;
export type CalendarEventType = (typeof CALENDAR_EVENT_TYPES)[number];

export const MAKEUP_REQUEST_STATUSES = [
  "requested",
  "approved",
  "scheduled",
  "completed",
  "rejected",
  "cancelled",
] as const;
export type MakeupRequestStatus = (typeof MAKEUP_REQUEST_STATUSES)[number];

export const WAITLIST_STATUSES = ["waiting", "promoted", "cancelled"] as const;
export type WaitlistStatus = (typeof WAITLIST_STATUSES)[number];

// -----------------------------------------------------------------------------
// Phase 12 Firestore Document Interfaces
// -----------------------------------------------------------------------------

export interface AcademicPolicyDocument {
  id: string; // "default"
  defaultClassDurationMinutes: number;
  allowedClassDurationsMinutes: number[];
  defaultMaxStudentsPerClass: number;
  hardMaxStudentsPerClass: number;
  absenceAlertThresholdCount: number;
  cancellationNoticeHours: number;
  rescheduleDeadlineHours: number;
  makeupEligibleAttendanceStatuses: AttendanceStatus[];
  makeupEligibleSessionStatuses: ClassSessionStatus[];
  maxMakeupsPerPeriod: number;
  makeupExpirationDays: number;
  updatedAt: string;
  updatedByUid: string | null;
}

export interface AcademicCalendarEventDocument {
  id: string;
  title: string;
  description: string;
  eventType: CalendarEventType;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  blocksRegularClasses: boolean;
  academicPeriodId: string | null;
  status: "active" | "cancelled";
  createdByUid: string;
  createdAt: string;
  updatedAt: string;
}

export interface WeeklyAvailabilitySlot {
  dayOfWeek: DayOfWeek;
  startTime: string; // HH:mm
  endTime: string; // HH:mm
}

export interface TeacherBlockedDate {
  date: string; // YYYY-MM-DD
  reason: string;
}

export interface TeacherAvailabilityDocument {
  id: string; // teacherId
  teacherId: string;
  timeZone: string;
  weeklySlots: WeeklyAvailabilitySlot[];
  blockedDates: TeacherBlockedDate[];
  updatedByUid: string;
  updatedAt: string;
}

export interface SubstituteAssignmentDocument {
  id: string;
  sessionId: string;
  classGroupId: string;
  originalTeacherId: string;
  substituteTeacherId: string;
  scheduledDate: string;
  startTime: string;
  endTime: string;
  reason: string;
  status: "assigned" | "completed" | "cancelled";
  assignedByUid: string;
  createdAt: string;
  updatedAt: string;
}

export interface ClassWaitlistDocument {
  id: string;
  classGroupId: string;
  studentId: string;
  enrollmentId: string;
  programId: string;
  academicLevelId: AcademicLevelId;
  academicPeriodId: string;
  position: number;
  status: WaitlistStatus;
  notes: string;
  promotedAssignmentId: string | null;
  createdByUid: string;
  createdAt: string;
  updatedAt: string;
}

export interface MakeupRequestDocument {
  id: string;
  studentId: string;
  classGroupId: string;
  academicPeriodId: string;
  originalSessionId: string;
  originalSessionDate: string;
  originalAttendanceStatus: AttendanceStatus | null;
  originalSessionStatus: ClassSessionStatus;
  reason: string;
  preferredDatesNotes: string;
  status: MakeupRequestStatus;
  makeupSessionId: string | null;
  reviewNotes: string;
  reviewedByUid: string | null;
  reviewedAt: string | null;
  requestedByUid: string;
  createdAt: string;
  updatedAt: string;
}

export interface PracticeLogDocument {
  id: string;
  studentId: string;
  classGroupId: string;
  sessionId: string | null;
  practiceDate: string; // YYYY-MM-DD
  durationMinutes: number;
  focusAreas: string;
  studentNotes: string;
  teacherFeedback: string;
  feedbackByUid: string | null;
  feedbackAt: string | null;
  createdAt: string;
  updatedAt: string;
}

// -----------------------------------------------------------------------------
// Phase 12 Zod Schemas
// -----------------------------------------------------------------------------

const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
const timeRegex = /^([01]\d|2[0-3]):[0-5]\d$/;

export const updateAcademicPolicySchema = z
  .object({
    defaultClassDurationMinutes: z.number().int().min(15).max(240),
    allowedClassDurationsMinutes: z
      .array(z.number().int().min(15).max(240))
      .min(1),
    defaultMaxStudentsPerClass: z.number().int().min(1).max(100),
    hardMaxStudentsPerClass: z.number().int().min(1).max(100),
    absenceAlertThresholdCount: z.number().int().min(1).max(30),
    cancellationNoticeHours: z.number().int().min(0).max(168),
    rescheduleDeadlineHours: z.number().int().min(0).max(168),
    makeupEligibleAttendanceStatuses: z.array(z.enum(ATTENDANCE_STATUSES)),
    makeupEligibleSessionStatuses: z.array(z.enum(CLASS_SESSION_STATUSES)),
    maxMakeupsPerPeriod: z.number().int().min(0).max(20),
    makeupExpirationDays: z.number().int().min(1).max(180),
  })
  .refine(
    (d) => d.defaultMaxStudentsPerClass <= d.hardMaxStudentsPerClass,
    {
      message: "Default max students cannot exceed hard institutional cap",
      path: ["defaultMaxStudentsPerClass"],
    }
  )
  .refine(
    (d) =>
      d.allowedClassDurationsMinutes.includes(d.defaultClassDurationMinutes),
    {
      message: "Default class duration must be included in allowed durations",
      path: ["defaultClassDurationMinutes"],
    }
  );

export const createCalendarEventSchema = z
  .object({
    title: z.string().trim().min(2).max(140),
    description: z.string().trim().max(1000).optional().default(""),
    eventType: z.enum(CALENDAR_EVENT_TYPES),
    startDate: z.string().regex(dateRegex, "Start date must be YYYY-MM-DD"),
    endDate: z.string().regex(dateRegex, "End date must be YYYY-MM-DD"),
    blocksRegularClasses: z.boolean().default(true),
    academicPeriodId: z.string().trim().nullable().optional().default(null),
  })
  .refine((d) => d.endDate >= d.startDate, {
    message: "End date must be on or after start date",
    path: ["endDate"],
  });

export const updateCalendarEventSchema = z.object({
  id: z.string().trim().min(1),
  title: z.string().trim().min(2).max(140).optional(),
  description: z.string().trim().max(1000).optional(),
  blocksRegularClasses: z.boolean().optional(),
  status: z.enum(["active", "cancelled"]).optional(),
});

export const updateTeacherAvailabilitySchema = z.object({
  teacherId: z.string().trim().min(1).optional(),
  timeZone: z.string().trim().min(2).max(60).default("America/New_York"),
  weeklySlots: z.array(
    z
      .object({
        dayOfWeek: z.number().int().min(0).max(6),
        startTime: z.string().regex(timeRegex),
        endTime: z.string().regex(timeRegex),
      })
      .refine((s) => s.endTime > s.startTime, {
        message: "Slot end time must be after start time",
      })
  ),
  blockedDates: z
    .array(
      z.object({
        date: z.string().regex(dateRegex),
        reason: z.string().trim().min(2).max(200),
      })
    )
    .default([]),
});

export const assignSubstituteSchema = z.object({
  substituteTeacherId: z.string().trim().min(1),
  reason: z.string().trim().min(3, "Reason is required").max(500),
});

export const recordSessionExecutionSchema = z
  .object({
    outcome: z.enum(["completed", "cancelled"]),
    cancellationReason: z.string().trim().max(500).optional().default(""),
    contentCovered: z.string().trim().max(3000).optional().default(""),
    assignedHomework: z.string().trim().max(2000).optional().default(""),
    recommendedPractice: z.string().trim().max(2000).optional().default(""),
    teacherNotes: z.string().trim().max(3000).optional().default(""),
    studentObservations: z
      .record(z.string(), z.string().trim().max(1000))
      .optional()
      .default({}),
  })
  .refine(
    (d) =>
      d.outcome !== "cancelled" || d.cancellationReason.trim().length >= 5,
    {
      message: "Cancellation reason (min 5 characters) is required when cancelling a class",
      path: ["cancellationReason"],
    }
  );

export const addToWaitlistSchema = z.object({
  studentId: z.string().trim().min(1),
  enrollmentId: z.string().trim().min(1),
  notes: z.string().trim().max(500).optional().default(""),
});

export const waitlistActionSchema = z.object({
  waitlistId: z.string().trim().min(1),
  action: z.enum(["promote", "cancel"]),
  reason: z.string().trim().max(500).optional().default(""),
});

export const createMakeupRequestSchema = z.object({
  originalSessionId: z.string().trim().min(1),
  reason: z.string().trim().min(5, "Please explain the makeup request reason").max(800),
  preferredDatesNotes: z.string().trim().max(500).optional().default(""),
});

export const reviewMakeupRequestSchema = z.object({
  requestId: z.string().trim().min(1),
  status: z.enum(["approved", "scheduled", "completed", "rejected", "cancelled"]),
  reviewNotes: z.string().trim().min(3).max(800),
  makeupSessionId: z.string().trim().nullable().optional(),
});

export const createPracticeLogSchema = z.object({
  classGroupId: z.string().trim().min(1),
  sessionId: z.string().trim().nullable().optional().default(null),
  practiceDate: z.string().regex(dateRegex, "Practice date must be YYYY-MM-DD"),
  durationMinutes: z.number().int().min(5).max(360),
  focusAreas: z.string().trim().min(2).max(400),
  studentNotes: z.string().trim().max(1500).optional().default(""),
});

export const teacherPracticeFeedbackSchema = z.object({
  logId: z.string().trim().min(1),
  teacherFeedback: z.string().trim().min(3).max(1500),
});
