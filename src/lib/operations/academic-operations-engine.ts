import type {
  AcademicCalendarEventDocument,
  AcademicPolicyDocument,
  MakeupRequestDocument,
  PracticeLogDocument,
  TeacherAvailabilityDocument,
} from "@/lib/db/academic-operations-models";
import type {
  AttendanceDocument,
  AttendanceStatus,
  ClassAssignmentDocument,
  ClassSessionDocument,
  ClassSessionStatus,
  DayOfWeek,
  ScheduleDocument,
} from "@/lib/db/operations-models";
import {
  doDateRangesOverlap,
  doTimeRangesOverlap,
  generateRecurringSessionDates,
  parseTimeToMinutes,
} from "./scheduling";

export const DEFAULT_ACADEMIC_POLICY: AcademicPolicyDocument = {
  id: "default",
  defaultClassDurationMinutes: 60,
  allowedClassDurationsMinutes: [30, 45, 60, 90, 120],
  defaultMaxStudentsPerClass: 8,
  hardMaxStudentsPerClass: 25,
  absenceAlertThresholdCount: 3,
  cancellationNoticeHours: 24,
  rescheduleDeadlineHours: 24,
  makeupEligibleAttendanceStatuses: ["excused"],
  makeupEligibleSessionStatuses: ["cancelled"],
  maxMakeupsPerPeriod: 2,
  makeupExpirationDays: 30,
  updatedAt: "",
  updatedByUid: null,
};

/**
 * Validates schedule or session duration against institutional academic policies.
 */
export function validateClassDurationAgainstPolicy(
  startTime: string,
  endTime: string,
  policy: AcademicPolicyDocument
): { valid: boolean; durationMinutes: number; error?: string } {
  const durationMinutes =
    parseTimeToMinutes(endTime) - parseTimeToMinutes(startTime);
  if (durationMinutes <= 0) {
    return {
      valid: false,
      durationMinutes,
      error: "End time must be after start time",
    };
  }
  if (!policy.allowedClassDurationsMinutes.includes(durationMinutes)) {
    return {
      valid: false,
      durationMinutes,
      error: `Class duration (${durationMinutes} min) is not allowed by institutional policy (allowed: ${policy.allowedClassDurationsMinutes.join(", ")} min)`,
    };
  }
  return { valid: true, durationMinutes };
}

/**
 * Validates class group capacity against institutional hard cap.
 */
export function validateClassCapacityAgainstPolicy(
  maxCapacity: number,
  policy: AcademicPolicyDocument
): { valid: boolean; error?: string } {
  if (maxCapacity < 1 || maxCapacity > policy.hardMaxStudentsPerClass) {
    return {
      valid: false,
      error: `Class capacity (${maxCapacity}) exceeds institutional limit (${policy.hardMaxStudentsPerClass})`,
    };
  }
  return { valid: true };
}

/**
 * Validates whether a reschedule or cancellation request satisfies the policy deadline.
 */
export function validateRescheduleDeadline(params: {
  sessionStartUtc: string;
  nowUtc?: string;
  requiredHours: number;
}): { allowed: boolean; hoursRemaining: number; error?: string } {
  const startMs = Date.parse(params.sessionStartUtc);
  const nowMs = Date.parse(params.nowUtc ?? new Date().toISOString());
  if (!Number.isFinite(startMs) || !Number.isFinite(nowMs)) {
    return { allowed: false, hoursRemaining: 0, error: "Invalid session timestamp" };
  }
  const hoursRemaining = (startMs - nowMs) / (1000 * 60 * 60);
  if (hoursRemaining < params.requiredHours) {
    return {
      allowed: false,
      hoursRemaining: Math.max(Math.round(hoursRemaining * 10) / 10, 0),
      error: `Requires at least ${params.requiredHours} hours notice before session start`,
    };
  }
  return {
    allowed: true,
    hoursRemaining: Math.round(hoursRemaining * 10) / 10,
  };
}

/**
 * Expands active institutional calendar events that block regular classes into YYYY-MM-DD dates.
 */
export function expandBlockedCalendarDates(
  events: AcademicCalendarEventDocument[]
): Set<string> {
  const blocked = new Set<string>();
  for (const evt of events) {
    if (evt.status !== "active" || !evt.blocksRegularClasses) continue;
    const cursor = new Date(`${evt.startDate}T00:00:00Z`);
    const end = new Date(`${evt.endDate}T00:00:00Z`);
    while (cursor <= end) {
      blocked.add(cursor.toISOString().slice(0, 10));
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
  }
  return blocked;
}

/**
 * Generates recurring session dates while automatically excluding institutional holidays/blackout dates.
 */
export function generateRecurringSessionDatesExcludingBlackouts(params: {
  schedule: Pick<ScheduleDocument, "dayOfWeek" | "startDate" | "endDate">;
  rangeStart: string;
  rangeEnd: string;
  blockedDates: Set<string>;
}): { generatedDates: string[]; skippedBlackoutDates: string[] } {
  const rawDates = generateRecurringSessionDates({
    dayOfWeek: params.schedule.dayOfWeek,
    scheduleStartDate: params.schedule.startDate,
    scheduleEndDate: params.schedule.endDate,
    rangeStart: params.rangeStart,
    rangeEnd: params.rangeEnd,
  });

  const generatedDates: string[] = [];
  const skippedBlackoutDates: string[] = [];

  for (const d of rawDates) {
    if (params.blockedDates.has(d)) {
      skippedBlackoutDates.push(d);
    } else {
      generatedDates.push(d);
    }
  }

  return { generatedDates, skippedBlackoutDates };
}

/**
 * Checks whether a teacher's declared availability allows teaching a given slot/date.
 * If no availability document exists yet, returns available=true (unrestricted until configured).
 */
export function isTeacherAvailableForSlot(params: {
  availability: TeacherAvailabilityDocument | null;
  dayOfWeek: DayOfWeek;
  startTime: string;
  endTime: string;
  dateIso?: string;
}): { available: boolean; reason?: string } {
  const { availability, dayOfWeek, startTime, endTime, dateIso } = params;
  if (!availability) return { available: true };

  if (dateIso) {
    const blocked = availability.blockedDates.find((b) => b.date === dateIso);
    if (blocked) {
      return {
        available: false,
        reason: `Teacher is unavailable on ${dateIso}: ${blocked.reason}`,
      };
    }
  }

  if (availability.weeklySlots.length === 0) {
    return { available: true };
  }

  const reqStart = parseTimeToMinutes(startTime);
  const reqEnd = parseTimeToMinutes(endTime);
  const fitsWindow = availability.weeklySlots.some((slot) => {
    if (slot.dayOfWeek !== dayOfWeek) return false;
    return (
      parseTimeToMinutes(slot.startTime) <= reqStart &&
      parseTimeToMinutes(slot.endTime) >= reqEnd
    );
  });

  if (!fitsWindow) {
    return {
      available: false,
      reason: `Requested time (${startTime}–${endTime}) falls outside teacher's declared weekly availability`,
    };
  }

  return { available: true };
}

/**
 * Prevents incompatible student schedule overlaps across active class assignments.
 */
export function detectStudentScheduleOverlap(
  targetClassSchedules: ScheduleDocument[],
  existingStudentSchedules: ScheduleDocument[]
): {
  hasOverlap: boolean;
  conflictingScheduleId: string | null;
  conflictingClassGroupId: string | null;
} {
  for (const target of targetClassSchedules) {
    if (target.status !== "active") continue;
    for (const existing of existingStudentSchedules) {
      if (existing.status !== "active") continue;
      if (existing.classGroupId === target.classGroupId) continue;
      if (existing.dayOfWeek !== target.dayOfWeek) continue;
      if (
        !doDateRangesOverlap(
          target.startDate,
          target.endDate,
          existing.startDate,
          existing.endDate
        )
      ) {
        continue;
      }
      if (
        doTimeRangesOverlap(
          target.startTime,
          target.endTime,
          existing.startTime,
          existing.endTime
        )
      ) {
        return {
          hasOverlap: true,
          conflictingScheduleId: existing.id,
          conflictingClassGroupId: existing.classGroupId,
        };
      }
    }
  }
  return {
    hasOverlap: false,
    conflictingScheduleId: null,
    conflictingClassGroupId: null,
  };
}

/**
 * Checks whether assigning a substitute teacher causes a session double-booking or availability violation.
 */
export function detectSessionSubstituteConflict(params: {
  targetSession: Pick<
    ClassSessionDocument,
    "id" | "scheduledDate" | "startTime" | "endTime" | "teacherId"
  >;
  substituteTeacherId: string;
  otherSessionsOnDate: ClassSessionDocument[];
  substituteAvailability?: TeacherAvailabilityDocument | null;
}): { hasConflict: boolean; reason?: string } {
  if (params.substituteTeacherId === params.targetSession.teacherId) {
    return {
      hasConflict: true,
      reason: "Substitute teacher must be different from the primary teacher",
    };
  }

  for (const s of params.otherSessionsOnDate) {
    if (s.id === params.targetSession.id) continue;
    if (s.status === "cancelled" || s.status === "rescheduled") continue;
    const effectiveTeacher = s.substituteTeacherId || s.teacherId;
    if (effectiveTeacher !== params.substituteTeacherId) continue;
    if (
      doTimeRangesOverlap(
        params.targetSession.startTime,
        params.targetSession.endTime,
        s.startTime,
        s.endTime
      )
    ) {
      return {
        hasConflict: true,
        reason: `Substitute teacher already has session ${s.id} (${s.startTime}–${s.endTime}) on ${s.scheduledDate}`,
      };
    }
  }

  if (params.substituteAvailability) {
    const dayOfWeek = new Date(
      `${params.targetSession.scheduledDate}T12:00:00Z`
    ).getUTCDay() as DayOfWeek;
    const availCheck = isTeacherAvailableForSlot({
      availability: params.substituteAvailability,
      dayOfWeek,
      startTime: params.targetSession.startTime,
      endTime: params.targetSession.endTime,
      dateIso: params.targetSession.scheduledDate,
    });
    if (!availCheck.available) {
      return { hasConflict: true, reason: availCheck.reason };
    }
  }

  return { hasConflict: false };
}

/**
 * Evaluates whether a student is eligible for a makeup class under institutional policy.
 */
export function evaluateMakeupEligibility(params: {
  attendanceStatus: AttendanceStatus | null;
  sessionStatus: ClassSessionStatus;
  existingMakeupsCountInPeriod: number;
  sessionDate: string;
  nowIso?: string;
  policy: AcademicPolicyDocument;
}): { eligible: boolean; reason?: string } {
  const {
    attendanceStatus,
    sessionStatus,
    existingMakeupsCountInPeriod,
    sessionDate,
    policy,
  } = params;

  const eligibleBySession =
    policy.makeupEligibleSessionStatuses.includes(sessionStatus);
  const eligibleByAttendance =
    attendanceStatus !== null &&
    policy.makeupEligibleAttendanceStatuses.includes(attendanceStatus);

  if (!eligibleBySession && !eligibleByAttendance) {
    return {
      eligible: false,
      reason: `Makeup classes are only permitted for eligible session statuses (${policy.makeupEligibleSessionStatuses.join(", ")}) or attendance statuses (${policy.makeupEligibleAttendanceStatuses.join(", ")})`,
    };
  }

  if (existingMakeupsCountInPeriod >= policy.maxMakeupsPerPeriod) {
    return {
      eligible: false,
      reason: `Student has reached the maximum of ${policy.maxMakeupsPerPeriod} makeup classes for this academic period`,
    };
  }

  const sessionMs = Date.parse(`${sessionDate}T00:00:00Z`);
  const nowMs = Date.parse(params.nowIso ?? new Date().toISOString());
  if (Number.isFinite(sessionMs) && Number.isFinite(nowMs)) {
    const daysElapsed = (nowMs - sessionMs) / (1000 * 60 * 60 * 24);
    if (daysElapsed > policy.makeupExpirationDays) {
      return {
        eligible: false,
        reason: `Makeup request window (${policy.makeupExpirationDays} days) has expired for session on ${sessionDate}`,
      };
    }
  }

  return { eligible: true };
}

export interface OperationalReportSummary {
  attendance: {
    totalRecords: number;
    presentCount: number;
    lateCount: number;
    absentCount: number;
    excusedCount: number;
    attendanceRatePercentage: number;
    sessionsMissingAttendance: number;
  };
  sessions: {
    total: number;
    completed: number;
    cancelled: number;
    scheduled: number;
    makeupSessions: number;
    substituteCoveredSessions: number;
  };
  makeups: {
    totalRequests: number;
    pendingRequests: number;
    approvedOrScheduled: number;
    completed: number;
    rejected: number;
  };
  teacherActivity: Array<{
    teacherId: string;
    completedSessions: number;
    cancelledSessions: number;
    substituteSessionsTaught: number;
    totalTeachingMinutes: number;
  }>;
  studentParticipation: {
    activeAssignmentsCount: number;
    totalPracticeLogs: number;
    totalPracticeMinutes: number;
    averagePracticeMinutesPerLog: number;
  };
}

/**
 * Pure operational reporting calculator derived strictly from real Firestore records.
 */
export function computeOperationalReports(params: {
  sessions: ClassSessionDocument[];
  attendance: AttendanceDocument[];
  makeupRequests: MakeupRequestDocument[];
  practiceLogs: PracticeLogDocument[];
  assignments: ClassAssignmentDocument[];
}): OperationalReportSummary {
  const { sessions, attendance, makeupRequests, practiceLogs, assignments } =
    params;

  let presentCount = 0;
  let lateCount = 0;
  let absentCount = 0;
  let excusedCount = 0;
  const sessionIdsWithAttendance = new Set<string>();

  for (const a of attendance) {
    sessionIdsWithAttendance.add(a.sessionId);
    if (a.status === "present") presentCount += 1;
    else if (a.status === "late") lateCount += 1;
    else if (a.status === "absent") absentCount += 1;
    else if (a.status === "excused") excusedCount += 1;
  }

  const totalAtt = attendance.length;
  const attendanceRatePercentage =
    totalAtt > 0
      ? Math.round(((presentCount + lateCount) / totalAtt) * 100)
      : 0;

  let completed = 0;
  let cancelled = 0;
  let scheduled = 0;
  let makeupSessions = 0;
  let substituteCoveredSessions = 0;
  let sessionsMissingAttendance = 0;

  const teacherMap = new Map<
    string,
    {
      teacherId: string;
      completedSessions: number;
      cancelledSessions: number;
      substituteSessionsTaught: number;
      totalTeachingMinutes: number;
    }
  >();

  const ensureTeacher = (tid: string) => {
    let entry = teacherMap.get(tid);
    if (!entry) {
      entry = {
        teacherId: tid,
        completedSessions: 0,
        cancelledSessions: 0,
        substituteSessionsTaught: 0,
        totalTeachingMinutes: 0,
      };
      teacherMap.set(tid, entry);
    }
    return entry;
  };

  for (const s of sessions) {
    if (s.sessionType === "makeup") makeupSessions += 1;
    if (s.substituteTeacherId) substituteCoveredSessions += 1;

    const effectiveTeacher = s.substituteTeacherId || s.teacherId;
    const durationMin = Math.max(
      parseTimeToMinutes(s.endTime) - parseTimeToMinutes(s.startTime),
      0
    );

    if (s.status === "completed") {
      completed += 1;
      const t = ensureTeacher(effectiveTeacher);
      t.completedSessions += 1;
      t.totalTeachingMinutes += durationMin;
      if (s.substituteTeacherId) t.substituteSessionsTaught += 1;
      if (!sessionIdsWithAttendance.has(s.id) && !s.attendanceCompleted) {
        sessionsMissingAttendance += 1;
      }
    } else if (s.status === "cancelled") {
      cancelled += 1;
      ensureTeacher(s.teacherId).cancelledSessions += 1;
    } else {
      scheduled += 1;
    }
  }

  const totalPracticeMinutes = practiceLogs.reduce(
    (acc, l) => acc + l.durationMinutes,
    0
  );

  return {
    attendance: {
      totalRecords: totalAtt,
      presentCount,
      lateCount,
      absentCount,
      excusedCount,
      attendanceRatePercentage,
      sessionsMissingAttendance,
    },
    sessions: {
      total: sessions.length,
      completed,
      cancelled,
      scheduled,
      makeupSessions,
      substituteCoveredSessions,
    },
    makeups: {
      totalRequests: makeupRequests.length,
      pendingRequests: makeupRequests.filter((m) => m.status === "requested")
        .length,
      approvedOrScheduled: makeupRequests.filter(
        (m) => m.status === "approved" || m.status === "scheduled"
      ).length,
      completed: makeupRequests.filter((m) => m.status === "completed").length,
      rejected: makeupRequests.filter((m) => m.status === "rejected").length,
    },
    teacherActivity: Array.from(teacherMap.values()).sort(
      (a, b) => b.totalTeachingMinutes - a.totalTeachingMinutes
    ),
    studentParticipation: {
      activeAssignmentsCount: assignments.filter((a) => a.status === "active")
        .length,
      totalPracticeLogs: practiceLogs.length,
      totalPracticeMinutes,
      averagePracticeMinutesPerLog:
        practiceLogs.length > 0
          ? Math.round(totalPracticeMinutes / practiceLogs.length)
          : 0,
    },
  };
}
