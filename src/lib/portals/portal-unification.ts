import { z } from "zod";
import type {
  AssessmentResultDocument,
  AssessmentSubmissionDocument,
} from "@/lib/db/assessment-models";
import type { ClassSessionDocument } from "@/lib/db/operations-models";

/**
 * Strict allowlist for student self-service profile updates.
 * Rejects any attempt to send privileged fields (role, accountStatus, enrollmentStatus, academicProgramIds, etc.).
 */
export const studentSelfProfileUpdateSchema = z
  .object({
    phone: z.string().trim().max(30).nullable().optional(),
    address: z.string().trim().max(250).nullable().optional(),
    preferredLanguage: z.enum(["es", "en"]).optional(),
  })
  .strict();

export type StudentSelfProfileUpdateInput = z.infer<
  typeof studentSelfProfileUpdateSchema
>;

/**
 * Five explicit assignment submission & grading lifecycle states for Teacher Assignments Dashboard.
 */
export const TEACHER_ASSIGNMENT_STATES = [
  "not_submitted",
  "awaiting_review",
  "reviewed",
  "returned_for_revision",
  "graded_published",
] as const;
export type TeacherAssignmentLifecycleState =
  (typeof TEACHER_ASSIGNMENT_STATES)[number];

/**
 * Pure classifier mapping existing Phase 07 submission + result documents into the 5 teacher workflow states.
 */
export function classifyTeacherAssignmentState(params: {
  submission: Pick<AssessmentSubmissionDocument, "status"> | null;
  result: Pick<AssessmentResultDocument, "status"> | null;
}): TeacherAssignmentLifecycleState {
  const { submission, result } = params;
  if (result?.status === "published") return "graded_published";
  if (submission?.status === "returned_for_revision") {
    return "returned_for_revision";
  }
  if (result?.status === "draft" || submission?.status === "under_review") {
    return "reviewed";
  }
  if (submission?.status === "submitted" || submission?.status === "late") {
    return "awaiting_review";
  }
  return "not_submitted";
}

export interface TeacherRosterStudentRow {
  studentId: string;
  studentCode: string;
  fullName: string;
  programId: string;
  academicLevelId: string;
  classGroupId: string;
  classGroupName: string;
  modality: string;
  enrollmentStatus: string;
  attendanceRatePercentage: number | null;
  practiceMinutesLast30Days: number;
}

/**
 * Pure 5-dimension teacher roster filter (program, academic level, class group, student name/code, enrollment status).
 */
export function filterTeacherRoster(
  rows: TeacherRosterStudentRow[],
  filters: {
    programId?: string;
    academicLevelId?: string;
    classGroupId?: string;
    enrollmentStatus?: string;
    search?: string;
  }
): TeacherRosterStudentRow[] {
  let out = rows;
  if (filters.programId) {
    out = out.filter((r) => r.programId === filters.programId);
  }
  if (filters.academicLevelId) {
    out = out.filter((r) => r.academicLevelId === filters.academicLevelId);
  }
  if (filters.classGroupId) {
    out = out.filter((r) => r.classGroupId === filters.classGroupId);
  }
  if (filters.enrollmentStatus) {
    out = out.filter((r) => r.enrollmentStatus === filters.enrollmentStatus);
  }
  if (filters.search?.trim()) {
    const q = filters.search.trim().toLowerCase();
    out = out.filter(
      (r) =>
        r.fullName.toLowerCase().includes(q) ||
        r.studentCode.toLowerCase().includes(q)
    );
  }
  return out;
}

/**
 * Sanitizes a ClassSessionDocument for student/parent display:
 * - Preserves substitute coverage, cancelled/rescheduled status, makeup type, and America/New_York timezone.
 * - Only exposes `onlineMeetingUrl` when session is active/scheduled/confirmed and modality is online/hybrid.
 */
export function sanitizeSessionForFamilyOrStudent(
  session: ClassSessionDocument,
  fallbackTimeZone = "America/New_York"
) {
  const canJoinOnline =
    (session.modality === "online" || session.modality === "hybrid") &&
    (session.status === "scheduled" || session.status === "confirmed") &&
    Boolean(session.onlineMeetingUrl);

  return {
    id: session.id,
    classGroupId: session.classGroupId,
    programId: session.programId,
    scheduledDate: session.scheduledDate,
    startTime: session.startTime,
    endTime: session.endTime,
    timeZone: session.timeZone || fallbackTimeZone,
    modality: session.modality,
    classroomId: session.classroomId,
    onlineMeetingUrl: canJoinOnline ? session.onlineMeetingUrl : null,
    status: session.status,
    sessionType: session.sessionType ?? "regular",
    teacherId: session.teacherId,
    substituteTeacherId: session.substituteTeacherId ?? null,
    isSubstituteCovered: Boolean(session.substituteTeacherId),
    cancellationReason:
      session.status === "cancelled" ? session.cancellationReason ?? "" : "",
    contentCovered: session.contentCovered,
    recommendedPractice: session.recommendedPractice,
  };
}

/**
 * Authoritative response contract for `GET /api/parent/overview`.
 * Never merges different children's grades, attendance, or financial balances into ambiguous totals.
 */
export interface ParentOverviewChildCard {
  studentId: string;
  studentCode: string;
  fullName: string;
  programIds: string[];
  currentAcademicLevel: string;
  modality: string;
  enrollmentStatus: string;
  relationshipType: string;
  isResponsiblePayer: boolean;
  attendanceSummary: {
    totalRecorded: number;
    presentCount: number;
    lateCount: number;
    excusedCount: number;
    absentCount: number;
    attendanceRatePercentage: number | null;
  };
  onboarding: {
    completionPercentage: number;
    isComplete: boolean;
  } | null;
  publishedGradesCount: number;
  validCertificatesCount: number;
  upcomingSessionsCount: number;
  /** Strictly null when parent is NOT an authorized responsible payer for this child */
  financialSummary: {
    outstandingBalanceCents: number;
    overdueInvoicesCount: number;
    currency: string;
  } | null;
}

export interface ParentOverviewResponse {
  timeZone: string;
  children: ParentOverviewChildCard[];
  /** Individualized family feed — every session explicitly tagged with childName + studentId */
  familyScheduleFeed: Array<
    ReturnType<typeof sanitizeSessionForFamilyOrStudent> & {
      studentId: string;
      studentName: string;
    }
  >;
  upcomingBlackouts: Array<{
    id: string;
    title: string;
    eventType: string;
    startDate: string;
    endDate: string;
  }>;
}
