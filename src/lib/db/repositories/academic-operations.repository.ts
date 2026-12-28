import { getAdminDb } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { nowTimestamp, toIsoString } from "@/lib/firebase/timestamps";
import type { UserRole } from "@/lib/auth/roles";
import type { AcademicLevelId } from "@/lib/db/models";
import type {
  AcademicCalendarEventDocument,
  AcademicPolicyDocument,
  CalendarEventType,
  ClassWaitlistDocument,
  MakeupRequestDocument,
  MakeupRequestStatus,
  PracticeLogDocument,
  SubstituteAssignmentDocument,
  TeacherAvailabilityDocument,
  TeacherBlockedDate,
  WeeklyAvailabilitySlot,
} from "@/lib/db/academic-operations-models";
import type {
  AttendanceDocument,
  AttendanceStatus,
  ClassAssignmentDocument,
  ClassSessionDocument,
  ClassSessionStatus,
} from "@/lib/db/operations-models";
import {
  DEFAULT_ACADEMIC_POLICY,
  computeOperationalReports,
  detectSessionSubstituteConflict,
  evaluateMakeupEligibility,
  expandBlockedCalendarDates,
  type OperationalReportSummary,
} from "@/lib/operations/academic-operations-engine";
import { DomainError } from "@/lib/db/errors";
import { writeAuditLog } from "./audit-logs.repository";
import { createInAppNotification } from "./notifications.repository";
import {
  assignStudentToClassAuthorized,
  getClassGroupById,
  listClassAssignments,
} from "./classes.repository";
import { getClassSessionById } from "./sessions.repository";

const POLICY_DOC_ID = "default";

// -----------------------------------------------------------------------------
// 1. Academic Policies
// -----------------------------------------------------------------------------

export async function getAcademicPolicy(): Promise<AcademicPolicyDocument> {
  const db = getAdminDb();
  const snap = await db
    .collection(COLLECTIONS.academicPolicies)
    .doc(POLICY_DOC_ID)
    .get();
  if (!snap.exists) return DEFAULT_ACADEMIC_POLICY;
  const d = snap.data() ?? {};
  return {
    id: POLICY_DOC_ID,
    defaultClassDurationMinutes: Number(
      d.defaultClassDurationMinutes ??
        DEFAULT_ACADEMIC_POLICY.defaultClassDurationMinutes
    ),
    allowedClassDurationsMinutes: Array.isArray(d.allowedClassDurationsMinutes)
      ? d.allowedClassDurationsMinutes.map(Number)
      : DEFAULT_ACADEMIC_POLICY.allowedClassDurationsMinutes,
    defaultMaxStudentsPerClass: Number(
      d.defaultMaxStudentsPerClass ??
        DEFAULT_ACADEMIC_POLICY.defaultMaxStudentsPerClass
    ),
    hardMaxStudentsPerClass: Number(
      d.hardMaxStudentsPerClass ??
        DEFAULT_ACADEMIC_POLICY.hardMaxStudentsPerClass
    ),
    absenceAlertThresholdCount: Number(
      d.absenceAlertThresholdCount ??
        DEFAULT_ACADEMIC_POLICY.absenceAlertThresholdCount
    ),
    cancellationNoticeHours: Number(
      d.cancellationNoticeHours ??
        DEFAULT_ACADEMIC_POLICY.cancellationNoticeHours
    ),
    rescheduleDeadlineHours: Number(
      d.rescheduleDeadlineHours ??
        DEFAULT_ACADEMIC_POLICY.rescheduleDeadlineHours
    ),
    makeupEligibleAttendanceStatuses: Array.isArray(
      d.makeupEligibleAttendanceStatuses
    )
      ? (d.makeupEligibleAttendanceStatuses as AttendanceStatus[])
      : DEFAULT_ACADEMIC_POLICY.makeupEligibleAttendanceStatuses,
    makeupEligibleSessionStatuses: Array.isArray(
      d.makeupEligibleSessionStatuses
    )
      ? (d.makeupEligibleSessionStatuses as ClassSessionStatus[])
      : DEFAULT_ACADEMIC_POLICY.makeupEligibleSessionStatuses,
    maxMakeupsPerPeriod: Number(
      d.maxMakeupsPerPeriod ?? DEFAULT_ACADEMIC_POLICY.maxMakeupsPerPeriod
    ),
    makeupExpirationDays: Number(
      d.makeupExpirationDays ?? DEFAULT_ACADEMIC_POLICY.makeupExpirationDays
    ),
    updatedAt: toIsoString(d.updatedAt) ?? "",
    updatedByUid: typeof d.updatedByUid === "string" ? d.updatedByUid : null,
  };
}

export async function updateAcademicPolicy(params: {
  actorUid: string;
  actorRole: UserRole;
  policy: Omit<AcademicPolicyDocument, "id" | "updatedAt" | "updatedByUid">;
}): Promise<AcademicPolicyDocument> {
  const db = getAdminDb();
  await db
    .collection(COLLECTIONS.academicPolicies)
    .doc(POLICY_DOC_ID)
    .set(
      {
        ...params.policy,
        updatedAt: nowTimestamp(),
        updatedByUid: params.actorUid,
      },
      { merge: true }
    );

  await writeAuditLog({
    action: "academic_policy.updated",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.academicPolicies,
    targetId: POLICY_DOC_ID,
    summary: "Updated institutional academic operations policies",
    metadata: {
      defaultClassDurationMinutes: params.policy.defaultClassDurationMinutes,
      hardMaxStudentsPerClass: params.policy.hardMaxStudentsPerClass,
      maxMakeupsPerPeriod: params.policy.maxMakeupsPerPeriod,
    },
  });

  return getAcademicPolicy();
}

// -----------------------------------------------------------------------------
// 2. Institutional Academic Calendar & Blackout Dates
// -----------------------------------------------------------------------------

function mapCalendarEvent(
  id: string,
  d: Record<string, unknown>
): AcademicCalendarEventDocument {
  return {
    id,
    title: String(d.title ?? ""),
    description: String(d.description ?? ""),
    eventType: (d.eventType as CalendarEventType) ?? "holiday",
    startDate: String(d.startDate ?? ""),
    endDate: String(d.endDate ?? ""),
    blocksRegularClasses: d.blocksRegularClasses !== false,
    academicPeriodId:
      typeof d.academicPeriodId === "string" ? d.academicPeriodId : null,
    status: d.status === "cancelled" ? "cancelled" : "active",
    createdByUid: String(d.createdByUid ?? ""),
    createdAt: toIsoString(d.createdAt) ?? "",
    updatedAt: toIsoString(d.updatedAt) ?? "",
  };
}

export async function listCalendarEvents(filters?: {
  academicPeriodId?: string;
  activeOnly?: boolean;
}): Promise<AcademicCalendarEventDocument[]> {
  const db = getAdminDb();
  const snap = await db
    .collection(COLLECTIONS.academicCalendarEvents)
    .limit(200)
    .get();
  let items = snap.docs.map((doc) => mapCalendarEvent(doc.id, doc.data()));
  if (filters?.academicPeriodId) {
    items = items.filter((e) => e.academicPeriodId === filters.academicPeriodId);
  }
  if (filters?.activeOnly) {
    items = items.filter((e) => e.status === "active");
  }
  return items.sort((a, b) => a.startDate.localeCompare(b.startDate));
}

export async function getActiveBlockedDatesSet(): Promise<Set<string>> {
  const events = await listCalendarEvents({ activeOnly: true });
  return expandBlockedCalendarDates(events);
}

export async function createCalendarEvent(params: {
  title: string;
  description: string;
  eventType: CalendarEventType;
  startDate: string;
  endDate: string;
  blocksRegularClasses: boolean;
  academicPeriodId: string | null;
  actorUid: string;
  actorRole: UserRole;
}): Promise<AcademicCalendarEventDocument> {
  const db = getAdminDb();
  const ref = db.collection(COLLECTIONS.academicCalendarEvents).doc();
  const now = nowTimestamp();
  await ref.set({
    title: params.title,
    description: params.description,
    eventType: params.eventType,
    startDate: params.startDate,
    endDate: params.endDate,
    blocksRegularClasses: params.blocksRegularClasses,
    academicPeriodId: params.academicPeriodId,
    status: "active",
    createdByUid: params.actorUid,
    createdAt: now,
    updatedAt: now,
  });

  await writeAuditLog({
    action: "calendar.event_created",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.academicCalendarEvents,
    targetId: ref.id,
    summary: `Created calendar event "${params.title}" (${params.startDate} to ${params.endDate})`,
    metadata: {
      eventType: params.eventType,
      blocksRegularClasses: params.blocksRegularClasses,
    },
  });

  const snap = await ref.get();
  return mapCalendarEvent(snap.id, snap.data() ?? {});
}

export async function updateCalendarEvent(params: {
  id: string;
  title?: string;
  description?: string;
  blocksRegularClasses?: boolean;
  status?: "active" | "cancelled";
  actorUid: string;
  actorRole: UserRole;
}): Promise<AcademicCalendarEventDocument> {
  const db = getAdminDb();
  const ref = db.collection(COLLECTIONS.academicCalendarEvents).doc(params.id);
  const snap = await ref.get();
  if (!snap.exists) throw new DomainError("CALENDAR_NOT_FOUND", "Calendar event not found", 404);

  const patch: Record<string, unknown> = { updatedAt: nowTimestamp() };
  if (params.title !== undefined) patch.title = params.title;
  if (params.description !== undefined) patch.description = params.description;
  if (params.blocksRegularClasses !== undefined) {
    patch.blocksRegularClasses = params.blocksRegularClasses;
  }
  if (params.status !== undefined) patch.status = params.status;

  await ref.update(patch);

  await writeAuditLog({
    action: "calendar.event_updated",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.academicCalendarEvents,
    targetId: params.id,
    summary: `Updated calendar event ${params.id}`,
    metadata: { changedFields: Object.keys(patch) },
  });

  const updated = await ref.get();
  return mapCalendarEvent(updated.id, updated.data() ?? {});
}

// -----------------------------------------------------------------------------
// 3. Teacher Availability & Substitute Teacher Coverage
// -----------------------------------------------------------------------------

export async function getTeacherAvailability(
  teacherId: string
): Promise<TeacherAvailabilityDocument | null> {
  const db = getAdminDb();
  const snap = await db
    .collection(COLLECTIONS.teacherAvailability)
    .doc(teacherId)
    .get();
  if (!snap.exists) return null;
  const d = snap.data() ?? {};
  return {
    id: snap.id,
    teacherId,
    timeZone: String(d.timeZone ?? "America/New_York"),
    weeklySlots: Array.isArray(d.weeklySlots)
      ? (d.weeklySlots as WeeklyAvailabilitySlot[])
      : [],
    blockedDates: Array.isArray(d.blockedDates)
      ? (d.blockedDates as TeacherBlockedDate[])
      : [],
    updatedByUid: String(d.updatedByUid ?? ""),
    updatedAt: toIsoString(d.updatedAt) ?? "",
  };
}

export async function saveTeacherAvailability(params: {
  teacherId: string;
  timeZone: string;
  weeklySlots: WeeklyAvailabilitySlot[];
  blockedDates: TeacherBlockedDate[];
  actorUid: string;
  actorRole: UserRole;
}): Promise<TeacherAvailabilityDocument> {
  const db = getAdminDb();
  await db
    .collection(COLLECTIONS.teacherAvailability)
    .doc(params.teacherId)
    .set(
      {
        teacherId: params.teacherId,
        timeZone: params.timeZone,
        weeklySlots: params.weeklySlots,
        blockedDates: params.blockedDates,
        updatedByUid: params.actorUid,
        updatedAt: nowTimestamp(),
      },
      { merge: true }
    );

  await writeAuditLog({
    action: "teacher.availability_updated",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.teacherAvailability,
    targetId: params.teacherId,
    summary: `Updated availability for teacher ${params.teacherId} (${params.weeklySlots.length} weekly slots, ${params.blockedDates.length} blocked dates)`,
  });

  return (await getTeacherAvailability(params.teacherId))!;
}

/**
 * Transactional substitute assignment preventing concurrent double-booking.
 */
export async function assignSubstituteTeacherToSession(params: {
  sessionId: string;
  substituteTeacherId: string;
  reason: string;
  actorUid: string;
  actorRole: UserRole;
}): Promise<SubstituteAssignmentDocument> {
  const session = await getClassSessionById(params.sessionId);
  if (!session) throw new DomainError("SESSION_NOT_FOUND", "Class session not found", 404);
  if (session.status === "completed" || session.status === "cancelled") {
    throw new DomainError(
      "SESSION_CLOSED",
      "Cannot assign a substitute to a completed or cancelled session",
      400
    );
  }

  const db = getAdminDb();
  const [subTeacherSnap, subAvailability] = await Promise.all([
    db.collection(COLLECTIONS.teachers).doc(params.substituteTeacherId).get(),
    getTeacherAvailability(params.substituteTeacherId),
  ]);
  if (!subTeacherSnap.exists) {
    throw new DomainError("TEACHER_NOT_FOUND", "Substitute teacher not found", 404);
  }
  const subData = subTeacherSnap.data() ?? {};
  if (subData.accountStatus && subData.accountStatus !== "active") {
    throw new DomainError("TEACHER_INACTIVE", "Substitute teacher account is not active", 400);
  }

  const subRef = db.collection(COLLECTIONS.substituteAssignments).doc();
  const sessionRef = db.collection(COLLECTIONS.classSessions).doc(session.id);
  const now = nowTimestamp();

  await db.runTransaction(async (tx) => {
    const sameDateSnap = await tx.get(
      db
        .collection(COLLECTIONS.classSessions)
        .where("scheduledDate", "==", session.scheduledDate)
        .limit(100)
    );
    const otherSessions: ClassSessionDocument[] = sameDateSnap.docs.map(
      (doc) => {
        const d = doc.data();
        return {
          id: doc.id,
          classGroupId: String(d.classGroupId ?? ""),
          scheduleId: typeof d.scheduleId === "string" ? d.scheduleId : null,
          teacherId: String(d.teacherId ?? ""),
          substituteTeacherId:
            typeof d.substituteTeacherId === "string"
              ? d.substituteTeacherId
              : null,
          programId: String(d.programId ?? ""),
          curriculumId: String(d.curriculumId ?? ""),
          lessonId: typeof d.lessonId === "string" ? d.lessonId : null,
          scheduledDate: String(d.scheduledDate ?? ""),
          startTime: String(d.startTime ?? "09:00"),
          endTime: String(d.endTime ?? "10:00"),
          timeZone: String(d.timeZone ?? "America/New_York"),
          startUtc: String(d.startUtc ?? ""),
          endUtc: String(d.endUtc ?? ""),
          modality: (d.modality as ClassSessionDocument["modality"]) ?? "in_person",
          classroomId: typeof d.classroomId === "string" ? d.classroomId : null,
          onlineMeetingUrl:
            typeof d.onlineMeetingUrl === "string" ? d.onlineMeetingUrl : null,
          status: (d.status as ClassSessionStatus) ?? "scheduled",
          deliveryStatus: "not_started",
          contentCovered: "",
          recommendedPractice: "",
          teacherNotes: "",
          administrativeNotes: "",
          createdAt: "",
          updatedAt: "",
        };
      }
    );

    const conflict = detectSessionSubstituteConflict({
      targetSession: session,
      substituteTeacherId: params.substituteTeacherId,
      otherSessionsOnDate: otherSessions,
      substituteAvailability: subAvailability,
    });
    if (conflict.hasConflict) {
      throw new DomainError(
        "SUBSTITUTE_CONFLICT",
        conflict.reason ?? "Substitute teacher has a schedule conflict",
        409
      );
    }

    tx.update(sessionRef, {
      substituteTeacherId: params.substituteTeacherId,
      substituteAssignedByUid: params.actorUid,
      updatedAt: now,
    });

    tx.set(subRef, {
      sessionId: session.id,
      classGroupId: session.classGroupId,
      originalTeacherId: session.teacherId,
      substituteTeacherId: params.substituteTeacherId,
      scheduledDate: session.scheduledDate,
      startTime: session.startTime,
      endTime: session.endTime,
      reason: params.reason,
      status: "assigned",
      assignedByUid: params.actorUid,
      createdAt: now,
      updatedAt: now,
    });
  });

  await writeAuditLog({
    action: "session.substitute_assigned",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.classSessions,
    targetId: session.id,
    summary: `Assigned substitute teacher ${params.substituteTeacherId} for session ${session.id}`,
    metadata: {
      originalTeacherId: session.teacherId,
      substituteTeacherId: params.substituteTeacherId,
      reason: params.reason,
    },
  });

  await createInAppNotification({
    idempotencyKey: `sub_assign_${session.id}_${params.substituteTeacherId}`,
    recipientUid: params.substituteTeacherId,
    category: "classes_attendance",
    type: "teacher.assignment_changed",
    title: "Substitute Class Assigned",
    message: `You have been assigned to cover class session on ${session.scheduledDate} (${session.startTime}–${session.endTime}).`,
    relatedEntityType: "classSessions",
    relatedEntityId: session.id,
  }).catch(() => undefined);

  return {
    id: subRef.id,
    sessionId: session.id,
    classGroupId: session.classGroupId,
    originalTeacherId: session.teacherId,
    substituteTeacherId: params.substituteTeacherId,
    scheduledDate: session.scheduledDate,
    startTime: session.startTime,
    endTime: session.endTime,
    reason: params.reason,
    status: "assigned",
    assignedByUid: params.actorUid,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

// -----------------------------------------------------------------------------
// 4. Class Execution Records (Completed/Cancelled + Lesson + Student Observations)
// -----------------------------------------------------------------------------

export async function recordClassSessionExecution(params: {
  sessionId: string;
  outcome: "completed" | "cancelled";
  cancellationReason: string;
  contentCovered: string;
  assignedHomework: string;
  recommendedPractice: string;
  teacherNotes: string;
  studentObservations: Record<string, string>;
  actorUid: string;
  actorRole: UserRole;
}): Promise<ClassSessionDocument> {
  const existing = await getClassSessionById(params.sessionId);
  if (!existing) throw new DomainError("SESSION_NOT_FOUND", "Session not found", 404);

  const db = getAdminDb();
  const now = nowTimestamp();
  await db
    .collection(COLLECTIONS.classSessions)
    .doc(existing.id)
    .update({
      status: params.outcome,
      deliveryStatus: params.outcome === "completed" ? "completed" : "not_started",
      cancellationReason:
        params.outcome === "cancelled" ? params.cancellationReason : "",
      contentCovered: params.contentCovered,
      assignedHomework: params.assignedHomework,
      recommendedPractice: params.recommendedPractice,
      teacherNotes: params.teacherNotes,
      studentObservations: params.studentObservations,
      executionRecordedAt: now,
      executionRecordedByUid: params.actorUid,
      updatedAt: now,
    });

  await writeAuditLog({
    action: "session.execution_recorded",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.classSessions,
    targetId: existing.id,
    summary: `Recorded class execution (${params.outcome}) for session ${existing.id}`,
    metadata: {
      outcome: params.outcome,
      observationCount: Object.keys(params.studentObservations).length,
    },
  });

  return (await getClassSessionById(existing.id))!;
}

// -----------------------------------------------------------------------------
// 5. Class Waitlist & Transactional Seat Promotion
// -----------------------------------------------------------------------------

function mapWaitlist(id: string, d: Record<string, unknown>): ClassWaitlistDocument {
  return {
    id,
    classGroupId: String(d.classGroupId ?? ""),
    studentId: String(d.studentId ?? ""),
    enrollmentId: String(d.enrollmentId ?? ""),
    programId: String(d.programId ?? ""),
    academicLevelId: (d.academicLevelId as AcademicLevelId) ?? "initiation",
    academicPeriodId: String(d.academicPeriodId ?? ""),
    position: Number(d.position ?? 1),
    status: (d.status as ClassWaitlistDocument["status"]) ?? "waiting",
    notes: String(d.notes ?? ""),
    promotedAssignmentId:
      typeof d.promotedAssignmentId === "string" ? d.promotedAssignmentId : null,
    createdByUid: String(d.createdByUid ?? ""),
    createdAt: toIsoString(d.createdAt) ?? "",
    updatedAt: toIsoString(d.updatedAt) ?? "",
  };
}

export async function listClassWaitlist(
  classGroupId?: string
): Promise<ClassWaitlistDocument[]> {
  const db = getAdminDb();
  let q: FirebaseFirestore.Query = db.collection(COLLECTIONS.classWaitlists);
  if (classGroupId) q = q.where("classGroupId", "==", classGroupId);
  const snap = await q.limit(100).get();
  return snap.docs
    .map((doc) => mapWaitlist(doc.id, doc.data()))
    .sort((a, b) => a.position - b.position);
}

export async function addStudentToClassWaitlist(params: {
  classGroupId: string;
  studentId: string;
  enrollmentId: string;
  notes: string;
  actorUid: string;
  actorRole: UserRole;
}): Promise<ClassWaitlistDocument> {
  const cls = await getClassGroupById(params.classGroupId);
  if (!cls) throw new DomainError("CLASS_NOT_FOUND", "Class group not found", 404);

  const existing = await listClassWaitlist(params.classGroupId);
  const alreadyWaiting = existing.some(
    (w) => w.studentId === params.studentId && w.status === "waiting"
  );
  if (alreadyWaiting) {
    throw new DomainError(
      "WAITLIST_DUPLICATE",
      "Student is already on the waitlist for this class group",
      409
    );
  }

  const nextPos =
    existing.filter((w) => w.status === "waiting").reduce((m, w) => Math.max(m, w.position), 0) + 1;

  const db = getAdminDb();
  const ref = db.collection(COLLECTIONS.classWaitlists).doc();
  const now = nowTimestamp();
  await ref.set({
    classGroupId: cls.id,
    studentId: params.studentId,
    enrollmentId: params.enrollmentId,
    programId: cls.programId,
    academicLevelId: cls.academicLevelId,
    academicPeriodId: cls.academicPeriodId,
    position: nextPos,
    status: "waiting",
    notes: params.notes,
    promotedAssignmentId: null,
    createdByUid: params.actorUid,
    createdAt: now,
    updatedAt: now,
  });

  await writeAuditLog({
    action: "class.waitlist_added",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.classWaitlists,
    targetId: ref.id,
    summary: `Added student ${params.studentId} to waitlist for class ${cls.code} (#${nextPos})`,
    metadata: { classGroupId: cls.id, position: nextPos },
  });

  const snap = await ref.get();
  return mapWaitlist(snap.id, snap.data() ?? {});
}

export async function promoteOrCancelWaitlistEntry(params: {
  waitlistId: string;
  action: "promote" | "cancel";
  reason: string;
  actorUid: string;
  actorRole: UserRole;
}): Promise<ClassWaitlistDocument> {
  const db = getAdminDb();
  const ref = db.collection(COLLECTIONS.classWaitlists).doc(params.waitlistId);
  const snap = await ref.get();
  if (!snap.exists) throw new DomainError("WAITLIST_NOT_FOUND", "Waitlist entry not found", 404);

  const entry = mapWaitlist(snap.id, snap.data() ?? {});
  if (entry.status !== "waiting") {
    throw new DomainError("WAITLIST_CLOSED", `Waitlist entry is already ${entry.status}`, 400);
  }

  if (params.action === "cancel") {
    await ref.update({
      status: "cancelled",
      notes: params.reason || entry.notes,
      updatedAt: nowTimestamp(),
    });
    const updated = await ref.get();
    return mapWaitlist(updated.id, updated.data() ?? {});
  }

  // Promote via authoritative class assignment (enforces capacity, compatibility, and student overlap)
  const assignment = await assignStudentToClassAuthorized({
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    classGroupId: entry.classGroupId,
    studentId: entry.studentId,
    enrollmentId: entry.enrollmentId,
  });

  await ref.update({
    status: "promoted",
    promotedAssignmentId: assignment.id,
    updatedAt: nowTimestamp(),
  });

  await writeAuditLog({
    action: "class.waitlist_promoted",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.classWaitlists,
    targetId: entry.id,
    summary: `Promoted waitlisted student ${entry.studentId} into class ${entry.classGroupId}`,
    metadata: { assignmentId: assignment.id },
  });

  const updated = await ref.get();
  return mapWaitlist(updated.id, updated.data() ?? {});
}

// -----------------------------------------------------------------------------
// 6. Makeup Class Requests
// -----------------------------------------------------------------------------

function mapMakeup(id: string, d: Record<string, unknown>): MakeupRequestDocument {
  return {
    id,
    studentId: String(d.studentId ?? ""),
    classGroupId: String(d.classGroupId ?? ""),
    academicPeriodId: String(d.academicPeriodId ?? ""),
    originalSessionId: String(d.originalSessionId ?? ""),
    originalSessionDate: String(d.originalSessionDate ?? ""),
    originalAttendanceStatus:
      (d.originalAttendanceStatus as AttendanceStatus) ?? null,
    originalSessionStatus:
      (d.originalSessionStatus as ClassSessionStatus) ?? "scheduled",
    reason: String(d.reason ?? ""),
    preferredDatesNotes: String(d.preferredDatesNotes ?? ""),
    status: (d.status as MakeupRequestStatus) ?? "requested",
    makeupSessionId:
      typeof d.makeupSessionId === "string" ? d.makeupSessionId : null,
    reviewNotes: String(d.reviewNotes ?? ""),
    reviewedByUid: typeof d.reviewedByUid === "string" ? d.reviewedByUid : null,
    reviewedAt: toIsoString(d.reviewedAt),
    requestedByUid: String(d.requestedByUid ?? ""),
    createdAt: toIsoString(d.createdAt) ?? "",
    updatedAt: toIsoString(d.updatedAt) ?? "",
  };
}

export async function listMakeupRequests(filters?: {
  studentId?: string;
  status?: MakeupRequestStatus;
}): Promise<MakeupRequestDocument[]> {
  const db = getAdminDb();
  let q: FirebaseFirestore.Query = db.collection(COLLECTIONS.makeupRequests);
  if (filters?.studentId) q = q.where("studentId", "==", filters.studentId);
  if (filters?.status) q = q.where("status", "==", filters.status);
  const snap = await q.limit(200).get();
  return snap.docs
    .map((doc) => mapMakeup(doc.id, doc.data()))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function createStudentMakeupRequest(params: {
  studentId: string;
  originalSessionId: string;
  reason: string;
  preferredDatesNotes: string;
  requestedByUid: string;
  actorRole: UserRole;
}): Promise<MakeupRequestDocument> {
  const session = await getClassSessionById(params.originalSessionId);
  if (!session) throw new DomainError("SESSION_NOT_FOUND", "Original class session not found", 404);

  const cls = await getClassGroupById(session.classGroupId);
  if (!cls) throw new DomainError("CLASS_NOT_FOUND", "Class group not found", 404);

  const db = getAdminDb();
  const [policy, attSnap, existingMakeups] = await Promise.all([
    getAcademicPolicy(),
    db
      .collection(COLLECTIONS.attendance)
      .doc(`${session.id}_${params.studentId}`)
      .get(),
    listMakeupRequests({ studentId: params.studentId }),
  ]);

  const duplicate = existingMakeups.some(
    (m) =>
      m.originalSessionId === session.id &&
      m.status !== "rejected" &&
      m.status !== "cancelled"
  );
  if (duplicate) {
    throw new DomainError(
      "MAKEUP_DUPLICATE",
      "A makeup request for this session already exists",
      409
    );
  }

  const periodCount = existingMakeups.filter(
    (m) =>
      m.academicPeriodId === cls.academicPeriodId &&
      m.status !== "rejected" &&
      m.status !== "cancelled"
  ).length;

  const attStatus = attSnap.exists
    ? ((attSnap.data()?.status as AttendanceStatus) ?? null)
    : null;

  const eligibility = evaluateMakeupEligibility({
    attendanceStatus: attStatus,
    sessionStatus: session.status,
    existingMakeupsCountInPeriod: periodCount,
    sessionDate: session.scheduledDate,
    policy,
  });

  if (!eligibility.eligible) {
    throw new DomainError(
      "MAKEUP_INELIGIBLE",
      eligibility.reason ?? "Session is not eligible for a makeup class",
      400
    );
  }

  const ref = db.collection(COLLECTIONS.makeupRequests).doc();
  const now = nowTimestamp();
  await ref.set({
    studentId: params.studentId,
    classGroupId: cls.id,
    academicPeriodId: cls.academicPeriodId,
    originalSessionId: session.id,
    originalSessionDate: session.scheduledDate,
    originalAttendanceStatus: attStatus,
    originalSessionStatus: session.status,
    reason: params.reason,
    preferredDatesNotes: params.preferredDatesNotes,
    status: "requested",
    makeupSessionId: null,
    reviewNotes: "",
    reviewedByUid: null,
    reviewedAt: null,
    requestedByUid: params.requestedByUid,
    createdAt: now,
    updatedAt: now,
  });

  await writeAuditLog({
    action: "makeup.requested",
    actorUid: params.requestedByUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.makeupRequests,
    targetId: ref.id,
    summary: `Makeup class requested for student ${params.studentId} (session ${session.id})`,
  });

  const snap = await ref.get();
  return mapMakeup(snap.id, snap.data() ?? {});
}

export async function reviewMakeupRequest(params: {
  requestId: string;
  status: "approved" | "scheduled" | "completed" | "rejected" | "cancelled";
  reviewNotes: string;
  makeupSessionId?: string | null;
  actorUid: string;
  actorRole: UserRole;
}): Promise<MakeupRequestDocument> {
  const db = getAdminDb();
  const ref = db.collection(COLLECTIONS.makeupRequests).doc(params.requestId);
  const snap = await ref.get();
  if (!snap.exists) throw new DomainError("MAKEUP_NOT_FOUND", "Makeup request not found", 404);

  const existing = mapMakeup(snap.id, snap.data() ?? {});
  const now = nowTimestamp();
  await ref.update({
    status: params.status,
    reviewNotes: params.reviewNotes,
    makeupSessionId:
      params.makeupSessionId !== undefined
        ? params.makeupSessionId
        : existing.makeupSessionId,
    reviewedByUid: params.actorUid,
    reviewedAt: now,
    updatedAt: now,
  });

  await writeAuditLog({
    action: params.status === "scheduled" ? "makeup.scheduled" : "makeup.decided",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.makeupRequests,
    targetId: params.requestId,
    summary: `Makeup request ${params.requestId} marked ${params.status}`,
    metadata: { status: params.status, makeupSessionId: params.makeupSessionId ?? null },
  });

  await createInAppNotification({
    idempotencyKey: `makeup_${params.requestId}_${params.status}`,
    recipientUid: existing.studentId,
    category: "classes_attendance",
    type: "schedule.changed",
    title: `Makeup Class Request: ${params.status}`,
    message: `Your makeup class request for ${existing.originalSessionDate} is now ${params.status}. ${params.reviewNotes}`,
    relatedEntityType: "makeupRequests",
    relatedEntityId: params.requestId,
  }).catch(() => undefined);

  const updated = await ref.get();
  return mapMakeup(updated.id, updated.data() ?? {});
}

// -----------------------------------------------------------------------------
// 7. Student Practice Logs
// -----------------------------------------------------------------------------

function mapPracticeLog(id: string, d: Record<string, unknown>): PracticeLogDocument {
  return {
    id,
    studentId: String(d.studentId ?? ""),
    classGroupId: String(d.classGroupId ?? ""),
    sessionId: typeof d.sessionId === "string" ? d.sessionId : null,
    practiceDate: String(d.practiceDate ?? ""),
    durationMinutes: Number(d.durationMinutes ?? 0),
    focusAreas: String(d.focusAreas ?? ""),
    studentNotes: String(d.studentNotes ?? ""),
    teacherFeedback: String(d.teacherFeedback ?? ""),
    feedbackByUid: typeof d.feedbackByUid === "string" ? d.feedbackByUid : null,
    feedbackAt: toIsoString(d.feedbackAt),
    createdAt: toIsoString(d.createdAt) ?? "",
    updatedAt: toIsoString(d.updatedAt) ?? "",
  };
}

export async function listPracticeLogs(filters?: {
  studentId?: string;
  classGroupId?: string;
}): Promise<PracticeLogDocument[]> {
  const db = getAdminDb();
  let q: FirebaseFirestore.Query = db.collection(COLLECTIONS.practiceLogs);
  if (filters?.studentId) q = q.where("studentId", "==", filters.studentId);
  if (filters?.classGroupId) q = q.where("classGroupId", "==", filters.classGroupId);
  const snap = await q.limit(150).get();
  return snap.docs
    .map((doc) => mapPracticeLog(doc.id, doc.data()))
    .sort((a, b) => b.practiceDate.localeCompare(a.practiceDate));
}

export async function createPracticeLog(params: {
  studentId: string;
  classGroupId: string;
  sessionId: string | null;
  practiceDate: string;
  durationMinutes: number;
  focusAreas: string;
  studentNotes: string;
}): Promise<PracticeLogDocument> {
  const db = getAdminDb();
  const ref = db.collection(COLLECTIONS.practiceLogs).doc();
  const now = nowTimestamp();
  await ref.set({
    studentId: params.studentId,
    classGroupId: params.classGroupId,
    sessionId: params.sessionId,
    practiceDate: params.practiceDate,
    durationMinutes: params.durationMinutes,
    focusAreas: params.focusAreas,
    studentNotes: params.studentNotes,
    teacherFeedback: "",
    feedbackByUid: null,
    feedbackAt: null,
    createdAt: now,
    updatedAt: now,
  });
  const snap = await ref.get();
  return mapPracticeLog(snap.id, snap.data() ?? {});
}

export async function addTeacherPracticeFeedback(params: {
  logId: string;
  teacherFeedback: string;
  teacherUid: string;
}): Promise<PracticeLogDocument> {
  const db = getAdminDb();
  const ref = db.collection(COLLECTIONS.practiceLogs).doc(params.logId);
  const snap = await ref.get();
  if (!snap.exists) throw new DomainError("PRACTICE_LOG_NOT_FOUND", "Practice log not found", 404);

  const now = nowTimestamp();
  await ref.update({
    teacherFeedback: params.teacherFeedback,
    feedbackByUid: params.teacherUid,
    feedbackAt: now,
    updatedAt: now,
  });
  const updated = await ref.get();
  return mapPracticeLog(updated.id, updated.data() ?? {});
}

// -----------------------------------------------------------------------------
// 8. Academic Operations Command Center & Operational Reports
// -----------------------------------------------------------------------------

export async function getAcademicOperationsReport(filters?: {
  academicPeriodId?: string;
}): Promise<{
  report: OperationalReportSummary;
  waitingListCount: number;
  studentsAwaitingPlacementCount: number;
  upcomingBlackoutCount: number;
  todaySessions: ClassSessionDocument[];
}> {
  const db = getAdminDb();
  const todayIso = new Date().toISOString().slice(0, 10);

  const [
    sessionsSnap,
    attendanceSnap,
    makeups,
    practiceLogs,
    assignments,
    waitlists,
    calendarEvents,
    onboardingSnap,
  ] = await Promise.all([
    db.collection(COLLECTIONS.classSessions).limit(500).get(),
    db.collection(COLLECTIONS.attendance).limit(1000).get(),
    listMakeupRequests(),
    listPracticeLogs(),
    listClassAssignments(),
    listClassWaitlist(),
    listCalendarEvents({ activeOnly: true }),
    db.collection(COLLECTIONS.studentOnboarding).limit(250).get(),
  ]);

  let sessions: ClassSessionDocument[] = sessionsSnap.docs.map((doc) => {
    const d = doc.data();
    return {
      id: doc.id,
      classGroupId: String(d.classGroupId ?? ""),
      scheduleId: typeof d.scheduleId === "string" ? d.scheduleId : null,
      teacherId: String(d.teacherId ?? ""),
      substituteTeacherId:
        typeof d.substituteTeacherId === "string" ? d.substituteTeacherId : null,
      sessionType:
        (d.sessionType as ClassSessionDocument["sessionType"]) ?? "regular",
      programId: String(d.programId ?? ""),
      curriculumId: String(d.curriculumId ?? ""),
      lessonId: typeof d.lessonId === "string" ? d.lessonId : null,
      scheduledDate: String(d.scheduledDate ?? ""),
      startTime: String(d.startTime ?? "09:00"),
      endTime: String(d.endTime ?? "10:00"),
      timeZone: String(d.timeZone ?? "America/New_York"),
      startUtc: String(d.startUtc ?? ""),
      endUtc: String(d.endUtc ?? ""),
      modality: (d.modality as ClassSessionDocument["modality"]) ?? "in_person",
      classroomId: typeof d.classroomId === "string" ? d.classroomId : null,
      onlineMeetingUrl:
        typeof d.onlineMeetingUrl === "string" ? d.onlineMeetingUrl : null,
      status: (d.status as ClassSessionStatus) ?? "scheduled",
      attendanceCompleted: Boolean(d.attendanceCompleted),
      deliveryStatus:
        (d.deliveryStatus as ClassSessionDocument["deliveryStatus"]) ??
        "not_started",
      contentCovered: String(d.contentCovered ?? ""),
      recommendedPractice: String(d.recommendedPractice ?? ""),
      teacherNotes: String(d.teacherNotes ?? ""),
      administrativeNotes: String(d.administrativeNotes ?? ""),
      createdAt: toIsoString(d.createdAt) ?? "",
      updatedAt: toIsoString(d.updatedAt) ?? "",
    };
  });

  let filteredAssignments: ClassAssignmentDocument[] = assignments;
  if (filters?.academicPeriodId) {
    filteredAssignments = assignments.filter(
      (a) => a.academicPeriodId === filters.academicPeriodId
    );
    const periodClassIds = new Set(
      filteredAssignments.map((a) => a.classGroupId)
    );
    sessions = sessions.filter((s) => periodClassIds.has(s.classGroupId));
  }

  const attendance: AttendanceDocument[] = attendanceSnap.docs.map((doc) => {
    const d = doc.data();
    return {
      id: doc.id,
      sessionId: String(d.sessionId ?? ""),
      classGroupId: String(d.classGroupId ?? ""),
      studentId: String(d.studentId ?? ""),
      programId: String(d.programId ?? ""),
      teacherId: String(d.teacherId ?? ""),
      scheduledDate: String(d.scheduledDate ?? ""),
      status: (d.status as AttendanceStatus) ?? "present",
      recordedByUid: String(d.recordedByUid ?? ""),
      recordedAt: toIsoString(d.recordedAt) ?? "",
      reason: String(d.reason ?? ""),
      administrativeNote: String(d.administrativeNote ?? ""),
      updatedAt: toIsoString(d.updatedAt) ?? "",
    };
  });

  const report = computeOperationalReports({
    sessions,
    attendance,
    makeupRequests: makeups,
    practiceLogs,
    assignments: filteredAssignments,
  });

  const studentsAwaitingPlacementCount = onboardingSnap.docs.filter((doc) => {
    const tasks = doc.data()?.tasks;
    if (!Array.isArray(tasks)) return false;
    const classTask = tasks.find(
      (t: { key?: string; completed?: boolean }) => t?.key === "class_assigned"
    );
    return classTask && !classTask.completed;
  }).length;

  const todaySessions = sessions
    .filter((s) => s.scheduledDate === todayIso)
    .sort((a, b) => a.startTime.localeCompare(b.startTime));

  return {
    report,
    waitingListCount: waitlists.filter((w) => w.status === "waiting").length,
    studentsAwaitingPlacementCount,
    upcomingBlackoutCount: calendarEvents.filter(
      (e) => e.blocksRegularClasses && e.endDate >= todayIso
    ).length,
    todaySessions,
  };
}
