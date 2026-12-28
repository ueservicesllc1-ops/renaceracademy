import type { Modality } from "@/lib/db/models";
import type { DayOfWeek, ScheduleDocument } from "@/lib/db/operations-models";

export function parseTimeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

export function doTimeRangesOverlap(
  startA: string,
  endA: string,
  startB: string,
  endB: string
): boolean {
  const sA = parseTimeToMinutes(startA);
  const eA = parseTimeToMinutes(endA);
  const sB = parseTimeToMinutes(startB);
  const eB = parseTimeToMinutes(endB);
  return sA < eB && sB < eA;
}

export function doDateRangesOverlap(
  startA: string,
  endA: string,
  startB: string,
  endB: string
): boolean {
  return startA <= endB && startB <= endA;
}

export interface ScheduleConflictResult {
  hasConflict: boolean;
  reason: "teacher_conflict" | "classroom_conflict" | "duplicate_schedule" | null;
  conflictingScheduleId: string | null;
}

/**
 * Pure conflict checker for teacher availability, physical classroom conflicts,
 * and duplicate schedules. Online schedules do not require a physical classroom.
 */
export function detectScheduleConflict(
  candidate: {
    id?: string;
    classGroupId: string;
    teacherId: string;
    dayOfWeek: DayOfWeek;
    startTime: string;
    endTime: string;
    startDate: string;
    endDate: string;
    modality: Modality;
    classroomId: string | null;
  },
  existingSchedules: ScheduleDocument[]
): ScheduleConflictResult {
  for (const existing of existingSchedules) {
    if (candidate.id && existing.id === candidate.id) continue;
    if (existing.status !== "active") continue;
    if (existing.dayOfWeek !== candidate.dayOfWeek) continue;
    if (
      !doDateRangesOverlap(
        candidate.startDate,
        candidate.endDate,
        existing.startDate,
        existing.endDate
      )
    ) {
      continue;
    }
    if (
      !doTimeRangesOverlap(
        candidate.startTime,
        candidate.endTime,
        existing.startTime,
        existing.endTime
      )
    ) {
      continue;
    }

    if (
      existing.classGroupId === candidate.classGroupId &&
      existing.startTime === candidate.startTime &&
      existing.endTime === candidate.endTime
    ) {
      return {
        hasConflict: true,
        reason: "duplicate_schedule",
        conflictingScheduleId: existing.id,
      };
    }

    if (existing.teacherId === candidate.teacherId) {
      return {
        hasConflict: true,
        reason: "teacher_conflict",
        conflictingScheduleId: existing.id,
      };
    }

    if (
      candidate.modality !== "online" &&
      existing.modality !== "online" &&
      candidate.classroomId &&
      existing.classroomId &&
      existing.classroomId === candidate.classroomId
    ) {
      return {
        hasConflict: true,
        reason: "classroom_conflict",
        conflictingScheduleId: existing.id,
      };
    }
  }

  return { hasConflict: false, reason: null, conflictingScheduleId: null };
}

/**
 * Deterministic ID guarantees idempotent recurring session generation.
 */
export function buildDeterministicSessionId(
  scheduleId: string,
  scheduledDate: string
): string {
  return `${scheduleId}_${scheduledDate}`;
}

/**
 * Generates YYYY-MM-DD dates matching `dayOfWeek` strictly clamped to
 * the intersection of [scheduleStart, scheduleEnd] and [rangeStart, rangeEnd].
 */
export function generateRecurringSessionDates(params: {
  dayOfWeek: DayOfWeek;
  scheduleStartDate: string;
  scheduleEndDate: string;
  rangeStart: string;
  rangeEnd: string;
}): string[] {
  const effectiveStart =
    params.rangeStart > params.scheduleStartDate
      ? params.rangeStart
      : params.scheduleStartDate;
  const effectiveEnd =
    params.rangeEnd < params.scheduleEndDate
      ? params.rangeEnd
      : params.scheduleEndDate;

  if (effectiveStart > effectiveEnd) return [];

  const dates: string[] = [];
  const cursor = new Date(`${effectiveStart}T12:00:00Z`);
  const end = new Date(`${effectiveEnd}T12:00:00Z`);

  while (cursor <= end) {
    if (cursor.getUTCDay() === params.dayOfWeek) {
      dates.push(cursor.toISOString().slice(0, 10));
    }
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }

  return dates;
}

/**
 * Converts a local date + HH:mm in an IANA time zone into an accurate UTC ISO string.
 */
export function localDateTimeToUtcIso(
  dateStr: string,
  timeStr: string,
  timeZone: string
): string {
  const [year, month, day] = dateStr.split("-").map(Number);
  const [hour, minute] = timeStr.split(":").map(Number);

  // Start with a UTC guess and adjust by the target timezone's offset at that instant
  const utcGuess = new Date(Date.UTC(year, month - 1, day, hour, minute, 0));
  const tzParts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(utcGuess);

  const getPart = (type: string) =>
    Number(tzParts.find((p) => p.type === type)?.value ?? "0");
  const tzAsUtc = Date.UTC(
    getPart("year"),
    getPart("month") - 1,
    getPart("day"),
    getPart("hour") === 24 ? 0 : getPart("hour"),
    getPart("minute"),
    getPart("second")
  );

  const offsetMs = tzAsUtc - utcGuess.getTime();
  return new Date(utcGuess.getTime() - offsetMs).toISOString();
}

export function formatUtcInTimeZone(isoUtc: string, timeZone: string): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone,
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(isoUtc));
}
