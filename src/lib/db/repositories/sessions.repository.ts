import { getAdminDb } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { nowTimestamp, toIsoString } from "@/lib/firebase/timestamps";
import type { UserRole } from "@/lib/auth/roles";
import type { Modality, PaginationOptions } from "@/lib/db/models";
import type {
  ClassSessionDocument,
  ClassSessionStatus,
} from "@/lib/db/operations-models";
import { DomainError } from "@/lib/db/errors";
import {
  buildDeterministicSessionId,
  localDateTimeToUtcIso,
} from "@/lib/operations/scheduling";
import {
  expandBlockedCalendarDates,
  generateRecurringSessionDatesExcludingBlackouts,
} from "@/lib/operations/academic-operations-engine";
import type { AcademicCalendarEventDocument } from "@/lib/db/academic-operations-models";
import { getScheduleById } from "./schedules.repository";
import { getClassGroupById, listClassAssignments } from "./classes.repository";
import { writeAuditLog } from "./audit-logs.repository";
import { createInAppNotification } from "./notifications.repository";

function mapSession(
  id: string,
  d: Record<string, unknown>
): ClassSessionDocument {
  return {
    id,
    classGroupId: String(d.classGroupId ?? ""),
    scheduleId: typeof d.scheduleId === "string" ? d.scheduleId : null,
    teacherId: String(d.teacherId ?? ""),
    programId: String(d.programId ?? ""),
    curriculumId: String(d.curriculumId ?? ""),
    lessonId: typeof d.lessonId === "string" ? d.lessonId : null,
    scheduledDate: String(d.scheduledDate ?? ""),
    startTime: String(d.startTime ?? "09:00"),
    endTime: String(d.endTime ?? "10:00"),
    timeZone: String(d.timeZone ?? "America/New_York"),
    startUtc: String(d.startUtc ?? ""),
    endUtc: String(d.endUtc ?? ""),
    modality: (d.modality as Modality) ?? "in_person",
    classroomId: typeof d.classroomId === "string" ? d.classroomId : null,
    onlineMeetingUrl:
      typeof d.onlineMeetingUrl === "string" ? d.onlineMeetingUrl : null,
    status: (d.status as ClassSessionStatus) ?? "scheduled",
    sessionType:
      (d.sessionType as ClassSessionDocument["sessionType"]) ?? "regular",
    substituteTeacherId:
      typeof d.substituteTeacherId === "string" ? d.substituteTeacherId : null,
    substituteAssignedByUid:
      typeof d.substituteAssignedByUid === "string"
        ? d.substituteAssignedByUid
        : null,
    cancellationReason: String(d.cancellationReason ?? ""),
    assignedHomework: String(d.assignedHomework ?? ""),
    studentObservations:
      d.studentObservations && typeof d.studentObservations === "object"
        ? (d.studentObservations as Record<string, string>)
        : {},
    executionRecordedAt: toIsoString(d.executionRecordedAt),
    executionRecordedByUid:
      typeof d.executionRecordedByUid === "string"
        ? d.executionRecordedByUid
        : null,
    attendanceCompleted: Boolean(d.attendanceCompleted),
    deliveryStatus:
      (d.deliveryStatus as ClassSessionDocument["deliveryStatus"]) ??
      "not_started",
    contentCovered: String(d.contentCovered ?? ""),
    recommendedPractice: String(d.recommendedPractice ?? ""),
    teacherNotes: String(d.teacherNotes ?? ""),
    administrativeNotes: String(d.administrativeNotes ?? ""),
    createdAt: toIsoString(d.createdAt) ?? new Date().toISOString(),
    updatedAt: toIsoString(d.updatedAt) ?? new Date().toISOString(),
  };
}

export async function getClassSessionById(
  id: string
): Promise<ClassSessionDocument | null> {
  const db = getAdminDb();
  const snap = await db.collection(COLLECTIONS.classSessions).doc(id).get();
  if (!snap.exists) return null;
  return mapSession(snap.id, snap.data() ?? {});
}

export async function listClassSessions(
  options: PaginationOptions & {
    classGroupId?: string;
    teacherId?: string;
    status?: ClassSessionStatus;
    dateFrom?: string;
    dateTo?: string;
  } = {}
): Promise<{ items: ClassSessionDocument[]; nextCursor: string | null }> {
  const db = getAdminDb();
  const pageLimit = Math.min(Math.max(options.limit ?? 30, 1), 100);

  let query: FirebaseFirestore.Query = db.collection(COLLECTIONS.classSessions);
  if (options.classGroupId) {
    query = query.where("classGroupId", "==", options.classGroupId);
  }
  if (options.teacherId) {
    query = query.where("teacherId", "==", options.teacherId);
  }
  if (options.status) {
    query = query.where("status", "==", options.status);
  }

  query = query.orderBy("scheduledDate", "asc").limit(pageLimit + 1);
  if (options.startAfterId) {
    const cursor = await db
      .collection(COLLECTIONS.classSessions)
      .doc(options.startAfterId)
      .get();
    if (cursor.exists) query = query.startAfter(cursor);
  }

  const snap = await query.get();
  const hasMore = snap.docs.length > pageLimit;
  const docs = hasMore ? snap.docs.slice(0, pageLimit) : snap.docs;
  let items = docs.map((doc) => mapSession(doc.id, doc.data()));

  if (options.dateFrom) {
    items = items.filter((s) => s.scheduledDate >= options.dateFrom!);
  }
  if (options.dateTo) {
    items = items.filter((s) => s.scheduledDate <= options.dateTo!);
  }

  return {
    items,
    nextCursor: hasMore ? docs[docs.length - 1]?.id ?? null : null,
  };
}

/**
 * Idempotent recurring session generator.
 * Deterministic document IDs (`${scheduleId}_${date}`) prevent duplicates on repeated runs.
 */
export async function generateSessionsForScheduleAuthorized(params: {
  actorUid: string;
  actorRole: UserRole;
  scheduleId: string;
  rangeStart: string;
  rangeEnd: string;
}): Promise<{
  createdCount: number;
  skippedExistingCount: number;
  skippedBlackoutCount: number;
  sessionIds: string[];
}> {
  const db = getAdminDb();
  const schedule = await getScheduleById(params.scheduleId);
  if (!schedule) {
    throw new DomainError("SCHEDULE_NOT_FOUND", "Schedule not found", 404);
  }
  if (schedule.status !== "active") {
    throw new DomainError(
      "SCHEDULE_INACTIVE",
      "Cannot generate sessions from an inactive or cancelled schedule.",
      400
    );
  }

  const cls = await getClassGroupById(schedule.classGroupId);
  if (!cls) {
    throw new DomainError("CLASS_NOT_FOUND", "Associated class group not found", 404);
  }

  // Respect institutional holidays & blackout dates from academicCalendarEvents
  const calSnap = await db
    .collection(COLLECTIONS.academicCalendarEvents)
    .where("status", "==", "active")
    .limit(200)
    .get();
  const calendarEvents = calSnap.docs.map((doc) => {
    const d = doc.data();
    return {
      id: doc.id,
      title: String(d.title ?? ""),
      description: String(d.description ?? ""),
      eventType: (d.eventType as AcademicCalendarEventDocument["eventType"]) ?? "holiday",
      startDate: String(d.startDate ?? ""),
      endDate: String(d.endDate ?? ""),
      blocksRegularClasses: d.blocksRegularClasses !== false,
      academicPeriodId:
        typeof d.academicPeriodId === "string" ? d.academicPeriodId : null,
      status: "active" as const,
      createdByUid: String(d.createdByUid ?? ""),
      createdAt: "",
      updatedAt: "",
    };
  });
  const blockedDates = expandBlockedCalendarDates(calendarEvents);

  const { generatedDates: dates, skippedBlackoutDates } =
    generateRecurringSessionDatesExcludingBlackouts({
      schedule,
      rangeStart: params.rangeStart,
      rangeEnd: params.rangeEnd,
      blockedDates,
    });

  if (dates.length === 0) {
    return {
      createdCount: 0,
      skippedExistingCount: 0,
      skippedBlackoutCount: skippedBlackoutDates.length,
      sessionIds: [],
    };
  }

  const now = nowTimestamp();
  const batch = db.batch();
  let createdCount = 0;
  let skippedExistingCount = 0;
  const sessionIds: string[] = [];

  for (const dateStr of dates) {
    const sessionId = buildDeterministicSessionId(schedule.id, dateStr);
    const ref = db.collection(COLLECTIONS.classSessions).doc(sessionId);
    const existing = await ref.get();
    if (existing.exists) {
      skippedExistingCount += 1;
      continue;
    }

    const startUtc = localDateTimeToUtcIso(
      dateStr,
      schedule.startTime,
      schedule.timeZone
    );
    const endUtc = localDateTimeToUtcIso(
      dateStr,
      schedule.endTime,
      schedule.timeZone
    );

    batch.set(ref, {
      classGroupId: cls.id,
      scheduleId: schedule.id,
      teacherId: schedule.teacherId,
      programId: cls.programId,
      curriculumId: cls.curriculumId,
      lessonId: null,
      scheduledDate: dateStr,
      startTime: schedule.startTime,
      endTime: schedule.endTime,
      timeZone: schedule.timeZone,
      startUtc,
      endUtc,
      modality: schedule.modality,
      classroomId: schedule.classroomId,
      onlineMeetingUrl: schedule.onlineMeetingUrl,
      status: "scheduled" as ClassSessionStatus,
      deliveryStatus: "not_started",
      contentCovered: "",
      recommendedPractice: "",
      teacherNotes: "",
      administrativeNotes: "",
      createdAt: now,
      updatedAt: now,
    });
    createdCount += 1;
    sessionIds.push(sessionId);
  }

  if (createdCount > 0) {
    await batch.commit();
    await writeAuditLog({
      action: "session.generated",
      actorUid: params.actorUid,
      actorRole: params.actorRole,
      targetCollection: COLLECTIONS.classSessions,
      targetId: schedule.id,
      summary: `Generated ${createdCount} sessions for schedule ${schedule.id} (${skippedExistingCount} existing skipped)`,
      metadata: {
        rangeStart: params.rangeStart,
        rangeEnd: params.rangeEnd,
        createdCount,
        skippedExistingCount,
      },
    });
  }

  return {
    createdCount,
    skippedExistingCount,
    skippedBlackoutCount: skippedBlackoutDates.length,
    sessionIds,
  };
}

export async function updateClassSessionAuthorized(params: {
  actorUid: string;
  actorRole: UserRole;
  sessionId: string;
  updates: Partial<{
    status: ClassSessionStatus;
    lessonId: string | null;
    scheduledDate: string;
    startTime: string;
    endTime: string;
    deliveryStatus: "not_started" | "partial" | "completed";
    contentCovered: string;
    recommendedPractice: string;
    teacherNotes: string;
    administrativeNotes: string;
  }>;
}): Promise<ClassSessionDocument> {
  const db = getAdminDb();
  const existing = await getClassSessionById(params.sessionId);
  if (!existing) {
    throw new DomainError("SESSION_NOT_FOUND", "Class session not found", 404);
  }

  const patch: Record<string, unknown> = {
    ...params.updates,
    updatedAt: nowTimestamp(),
  };

  if (
    params.updates.scheduledDate ||
    params.updates.startTime ||
    params.updates.endTime
  ) {
    const nextDate = params.updates.scheduledDate ?? existing.scheduledDate;
    const nextStart = params.updates.startTime ?? existing.startTime;
    const nextEnd = params.updates.endTime ?? existing.endTime;
    patch.startUtc = localDateTimeToUtcIso(nextDate, nextStart, existing.timeZone);
    patch.endUtc = localDateTimeToUtcIso(nextDate, nextEnd, existing.timeZone);
  }

  await db
    .collection(COLLECTIONS.classSessions)
    .doc(params.sessionId)
    .update(patch);

  await writeAuditLog({
    action: "session.updated",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.classSessions,
    targetId: params.sessionId,
    summary: `Updated session ${params.sessionId} (${params.updates.status ?? existing.status})`,
    metadata: {
      previousStatus: existing.status,
      newStatus: params.updates.status ?? existing.status,
      changedFields: Object.keys(params.updates),
    },
  });

  if (
    params.updates.status === "cancelled" ||
    params.updates.status === "rescheduled"
  ) {
    const assignments = await listClassAssignments({
      classGroupId: existing.classGroupId,
      activeOnly: true,
    });
    const notifType =
      params.updates.status === "cancelled"
        ? "session.cancelled"
        : "session.rescheduled";
    const recipients = new Set<string>([
      existing.teacherId,
      ...assignments.map((a) => a.studentId),
    ]);
    await Promise.all(
      Array.from(recipients).map((uid) =>
        createInAppNotification({
          recipientUid: uid,
          type: notifType,
          title:
            params.updates.status === "cancelled"
              ? "Class Session Cancelled"
              : "Class Session Rescheduled",
          message: `Session on ${existing.scheduledDate} (${existing.startTime}) has been ${params.updates.status}.`,
          relatedEntityType: "classSessions",
          relatedEntityId: params.sessionId,
        })
      )
    );
  }

  const refreshed = await getClassSessionById(params.sessionId);
  return refreshed ?? existing;
}
