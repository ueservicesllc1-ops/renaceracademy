import { getAdminDb } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { nowTimestamp, toIsoString } from "@/lib/firebase/timestamps";
import type { UserRole } from "@/lib/auth/roles";
import type { Modality } from "@/lib/db/models";
import type {
  ClassroomDocument,
  DayOfWeek,
  ScheduleDocument,
} from "@/lib/db/operations-models";
import { DomainError } from "@/lib/db/errors";
import { detectScheduleConflict } from "@/lib/operations/scheduling";
import {
  isTeacherAvailableForSlot,
  validateClassDurationAgainstPolicy,
} from "@/lib/operations/academic-operations-engine";
import {
  getAcademicPolicy,
  getTeacherAvailability,
} from "./academic-operations.repository";
import { getInstitutionalSettings } from "./settings.repository";
import { getClassGroupById } from "./classes.repository";
import { writeAuditLog } from "./audit-logs.repository";
import { createInAppNotification } from "./notifications.repository";

function mapClassroom(
  id: string,
  d: Record<string, unknown>
): ClassroomDocument {
  return {
    id,
    name: String(d.name ?? ""),
    location: String(d.location ?? ""),
    description: String(d.description ?? ""),
    maxCapacity: Number(d.maxCapacity ?? 1),
    equipment: Array.isArray(d.equipment) ? d.equipment.map(String) : [],
    accessibilityNotes: String(d.accessibilityNotes ?? ""),
    isVirtual: Boolean(d.isVirtual),
    status: d.status === "inactive" ? "inactive" : "active",
    createdAt: toIsoString(d.createdAt) ?? new Date().toISOString(),
    updatedAt: toIsoString(d.updatedAt) ?? new Date().toISOString(),
  };
}

function mapSchedule(
  id: string,
  d: Record<string, unknown>
): ScheduleDocument {
  return {
    id,
    classGroupId: String(d.classGroupId ?? ""),
    teacherId: String(d.teacherId ?? ""),
    programId: String(d.programId ?? ""),
    dayOfWeek: Number(d.dayOfWeek ?? 1) as DayOfWeek,
    startTime: String(d.startTime ?? "09:00"),
    endTime: String(d.endTime ?? "10:00"),
    timeZone: String(d.timeZone ?? "America/New_York"),
    startDate: String(d.startDate ?? ""),
    endDate: String(d.endDate ?? ""),
    modality: (d.modality as Modality) ?? "in_person",
    classroomId: typeof d.classroomId === "string" ? d.classroomId : null,
    onlineMeetingUrl:
      typeof d.onlineMeetingUrl === "string" ? d.onlineMeetingUrl : null,
    status: (d.status as ScheduleDocument["status"]) ?? "active",
    createdAt: toIsoString(d.createdAt) ?? new Date().toISOString(),
    updatedAt: toIsoString(d.updatedAt) ?? new Date().toISOString(),
  };
}

export async function listClassrooms(): Promise<ClassroomDocument[]> {
  const db = getAdminDb();
  const snap = await db.collection(COLLECTIONS.classrooms).orderBy("name", "asc").get();
  return snap.docs.map((doc) => mapClassroom(doc.id, doc.data()));
}

export async function createClassroomAuthorized(params: {
  actorUid: string;
  actorRole: UserRole;
  name: string;
  location: string;
  description: string;
  maxCapacity: number;
  equipment: string[];
  accessibilityNotes: string;
  isVirtual: boolean;
  status: "active" | "inactive";
}): Promise<ClassroomDocument> {
  const db = getAdminDb();
  const ref = db.collection(COLLECTIONS.classrooms).doc();
  const now = nowTimestamp();
  const data = { ...params, createdAt: now, updatedAt: now };
  delete (data as Record<string, unknown>).actorUid;
  delete (data as Record<string, unknown>).actorRole;

  await ref.set(data);
  await writeAuditLog({
    action: "classroom.created",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.classrooms,
    targetId: ref.id,
    summary: `Created classroom "${params.name}" (capacity ${params.maxCapacity})`,
    metadata: { location: params.location, isVirtual: params.isVirtual },
  });

  return mapClassroom(ref.id, data);
}

export async function updateClassroomAuthorized(params: {
  actorUid: string;
  actorRole: UserRole;
  classroomId: string;
  updates: Partial<Omit<ClassroomDocument, "id" | "createdAt" | "updatedAt">>;
}): Promise<ClassroomDocument> {
  const db = getAdminDb();
  const ref = db.collection(COLLECTIONS.classrooms).doc(params.classroomId);
  const snap = await ref.get();
  if (!snap.exists) {
    throw new DomainError("CLASSROOM_NOT_FOUND", "Classroom not found", 404);
  }
  await ref.update({ ...params.updates, updatedAt: nowTimestamp() });
  await writeAuditLog({
    action: "classroom.updated",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.classrooms,
    targetId: params.classroomId,
    summary: `Updated classroom ${params.classroomId}`,
    metadata: { changedFields: Object.keys(params.updates) },
  });
  const updated = await ref.get();
  return mapClassroom(updated.id, updated.data() ?? {});
}

export async function listSchedules(filters?: {
  classGroupId?: string;
  teacherId?: string;
  programId?: string;
  classroomId?: string;
  modality?: Modality;
  status?: ScheduleDocument["status"];
}): Promise<ScheduleDocument[]> {
  const db = getAdminDb();
  let query: FirebaseFirestore.Query = db.collection(COLLECTIONS.schedules);
  if (filters?.classGroupId) {
    query = query.where("classGroupId", "==", filters.classGroupId);
  }
  if (filters?.teacherId) query = query.where("teacherId", "==", filters.teacherId);
  if (filters?.programId) query = query.where("programId", "==", filters.programId);
  if (filters?.classroomId) {
    query = query.where("classroomId", "==", filters.classroomId);
  }
  if (filters?.modality) query = query.where("modality", "==", filters.modality);
  if (filters?.status) query = query.where("status", "==", filters.status);

  const snap = await query.get();
  return snap.docs
    .map((doc) => mapSchedule(doc.id, doc.data()))
    .sort((a, b) => a.dayOfWeek - b.dayOfWeek || a.startTime.localeCompare(b.startTime));
}

export async function getScheduleById(
  id: string
): Promise<ScheduleDocument | null> {
  const db = getAdminDb();
  const snap = await db.collection(COLLECTIONS.schedules).doc(id).get();
  if (!snap.exists) return null;
  return mapSchedule(snap.id, snap.data() ?? {});
}

export async function createScheduleAuthorized(params: {
  actorUid: string;
  actorRole: UserRole;
  classGroupId: string;
  dayOfWeek: DayOfWeek;
  startTime: string;
  endTime: string;
  timeZone?: string;
  startDate: string;
  endDate: string;
  modality: Modality;
  classroomId?: string | null;
  onlineMeetingUrl?: string | null;
}): Promise<ScheduleDocument> {
  const db = getAdminDb();
  const cls = await getClassGroupById(params.classGroupId);
  if (!cls) {
    throw new DomainError("CLASS_NOT_FOUND", "Class group not found", 404);
  }

  if (params.modality !== "online" && params.classroomId) {
    const roomSnap = await db
      .collection(COLLECTIONS.classrooms)
      .doc(params.classroomId)
      .get();
    if (!roomSnap.exists || roomSnap.data()?.status !== "active") {
      throw new DomainError(
        "CLASSROOM_UNAVAILABLE",
        "Selected classroom does not exist or is inactive.",
        400
      );
    }
    const roomCapacity = Number(roomSnap.data()?.maxCapacity ?? 0);
    if (cls.maxCapacity > roomCapacity) {
      throw new DomainError(
        "CLASSROOM_CAPACITY_EXCEEDED",
        `Classroom capacity (${roomCapacity}) is smaller than class group capacity (${cls.maxCapacity}).`,
        400
      );
    }
  }

  const [settings, policy, teacherAvailability] = await Promise.all([
    getInstitutionalSettings(),
    getAcademicPolicy(),
    getTeacherAvailability(cls.teacherId),
  ]);
  const resolvedTimeZone = params.timeZone || settings.timeZone || "America/New_York";

  // Enforce institutional class duration policy
  const durationCheck = validateClassDurationAgainstPolicy(
    params.startTime,
    params.endTime,
    policy
  );
  if (!durationCheck.valid) {
    throw new DomainError(
      "DURATION_POLICY_VIOLATION",
      durationCheck.error ?? "Schedule duration violates institutional policy.",
      400
    );
  }

  // Enforce teacher declared weekly availability
  const availCheck = isTeacherAvailableForSlot({
    availability: teacherAvailability,
    dayOfWeek: params.dayOfWeek,
    startTime: params.startTime,
    endTime: params.endTime,
  });
  if (!availCheck.available) {
    throw new DomainError(
      "TEACHER_UNAVAILABLE",
      availCheck.reason ?? "Teacher is not available for the requested slot.",
      409
    );
  }

  const ref = db.collection(COLLECTIONS.schedules).doc();
  const now = nowTimestamp();
  const data = {
    classGroupId: cls.id,
    teacherId: cls.teacherId,
    programId: cls.programId,
    dayOfWeek: params.dayOfWeek,
    startTime: params.startTime,
    endTime: params.endTime,
    timeZone: resolvedTimeZone,
    startDate: params.startDate,
    endDate: params.endDate,
    modality: params.modality,
    classroomId: params.modality === "online" ? null : params.classroomId ?? null,
    onlineMeetingUrl: params.onlineMeetingUrl ?? null,
    status: "active" as const,
    createdAt: now,
    updatedAt: now,
  };

  // Transactional conflict validation prevents concurrent teacher or classroom double-booking
  await db.runTransaction(async (tx) => {
    const activeSnap = await tx.get(
      db.collection(COLLECTIONS.schedules).where("status", "==", "active")
    );
    const activeSchedules = activeSnap.docs.map((doc) =>
      mapSchedule(doc.id, doc.data())
    );
    const conflict = detectScheduleConflict(
      {
        classGroupId: cls.id,
        teacherId: cls.teacherId,
        dayOfWeek: params.dayOfWeek,
        startTime: params.startTime,
        endTime: params.endTime,
        startDate: params.startDate,
        endDate: params.endDate,
        modality: params.modality,
        classroomId:
          params.modality === "online" ? null : params.classroomId ?? null,
      },
      activeSchedules
    );

    if (conflict.hasConflict) {
      const msg =
        conflict.reason === "teacher_conflict"
          ? "Teacher is already scheduled for another class at this time."
          : conflict.reason === "classroom_conflict"
          ? "Selected physical classroom is already booked at this time."
          : "Duplicate schedule already exists for this class group.";
      throw new DomainError(
        conflict.reason?.toUpperCase() ?? "SCHEDULE_CONFLICT",
        msg,
        409
      );
    }

    tx.set(ref, data);
  });

  await Promise.all([
    writeAuditLog({
      action: "schedule.created",
      actorUid: params.actorUid,
      actorRole: params.actorRole,
      targetCollection: COLLECTIONS.schedules,
      targetId: ref.id,
      summary: `Scheduled class ${cls.code} (${params.startTime}-${params.endTime} ${resolvedTimeZone})`,
      metadata: {
        classGroupId: cls.id,
        teacherId: cls.teacherId,
        classroomId: data.classroomId,
      },
    }),
    createInAppNotification({
      recipientUid: cls.teacherId,
      type: "schedule.changed",
      title: "New Class Schedule",
      message: `${cls.name} scheduled ${params.startTime}-${params.endTime} (${resolvedTimeZone}).`,
      relatedEntityType: "schedules",
      relatedEntityId: ref.id,
    }),
  ]);

  return mapSchedule(ref.id, data);
}

export async function cancelScheduleAuthorized(params: {
  actorUid: string;
  actorRole: UserRole;
  scheduleId: string;
}): Promise<ScheduleDocument> {
  const db = getAdminDb();
  const existing = await getScheduleById(params.scheduleId);
  if (!existing) {
    throw new DomainError("SCHEDULE_NOT_FOUND", "Schedule not found", 404);
  }
  await db.collection(COLLECTIONS.schedules).doc(params.scheduleId).update({
    status: "cancelled",
    updatedAt: nowTimestamp(),
  });
  await writeAuditLog({
    action: "schedule.updated",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.schedules,
    targetId: params.scheduleId,
    summary: `Cancelled schedule ${params.scheduleId}`,
    metadata: { classGroupId: existing.classGroupId },
  });
  return { ...existing, status: "cancelled" };
}
