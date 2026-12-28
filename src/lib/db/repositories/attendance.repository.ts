import { getAdminDb } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { nowTimestamp, toIsoString } from "@/lib/firebase/timestamps";
import type { UserRole } from "@/lib/auth/roles";
import type {
  AttendanceDocument,
  AttendanceStatus,
  ClassSessionStatus,
} from "@/lib/db/operations-models";
import { DomainError } from "@/lib/db/errors";
import {
  calculateAttendanceSummary,
  type AttendanceSummary,
} from "@/lib/operations/attendance-calc";
import { getClassSessionById } from "./sessions.repository";
import { listClassAssignments } from "./classes.repository";
import { writeAuditLog } from "./audit-logs.repository";

function mapAttendance(
  id: string,
  d: Record<string, unknown>
): AttendanceDocument {
  return {
    id,
    sessionId: String(d.sessionId ?? ""),
    classGroupId: String(d.classGroupId ?? ""),
    studentId: String(d.studentId ?? ""),
    programId: String(d.programId ?? ""),
    teacherId: String(d.teacherId ?? ""),
    scheduledDate: String(d.scheduledDate ?? ""),
    status: (d.status as AttendanceStatus) ?? "present",
    recordedByUid: String(d.recordedByUid ?? ""),
    recordedAt: toIsoString(d.recordedAt) ?? new Date().toISOString(),
    reason: String(d.reason ?? ""),
    administrativeNote: String(d.administrativeNote ?? ""),
    updatedAt: toIsoString(d.updatedAt) ?? new Date().toISOString(),
  };
}

export async function listAttendance(filters?: {
  sessionId?: string;
  classGroupId?: string;
  studentId?: string;
  teacherId?: string;
  programId?: string;
  status?: AttendanceStatus;
  dateFrom?: string;
  dateTo?: string;
}): Promise<AttendanceDocument[]> {
  const db = getAdminDb();
  let query: FirebaseFirestore.Query = db.collection(COLLECTIONS.attendance);
  if (filters?.sessionId) query = query.where("sessionId", "==", filters.sessionId);
  if (filters?.classGroupId) {
    query = query.where("classGroupId", "==", filters.classGroupId);
  }
  if (filters?.studentId) query = query.where("studentId", "==", filters.studentId);
  if (filters?.teacherId) query = query.where("teacherId", "==", filters.teacherId);
  if (filters?.programId) query = query.where("programId", "==", filters.programId);
  if (filters?.status) query = query.where("status", "==", filters.status);

  const snap = await query.orderBy("scheduledDate", "desc").limit(100).get();
  let items = snap.docs.map((doc) => mapAttendance(doc.id, doc.data()));

  if (filters?.dateFrom) {
    items = items.filter((a) => a.scheduledDate >= filters.dateFrom!);
  }
  if (filters?.dateTo) {
    items = items.filter((a) => a.scheduledDate <= filters.dateTo!);
  }
  return items;
}

/**
 * Records or corrects attendance for enrolled students in a specific session.
 * Rejects attendance for students not enrolled in the class group and for cancelled sessions.
 */
export async function recordAttendanceAuthorized(params: {
  actorUid: string;
  actorRole: UserRole;
  sessionId: string;
  entries: Array<{
    studentId: string;
    status: AttendanceStatus;
    reason?: string;
    administrativeNote?: string;
  }>;
}): Promise<{ recorded: number; corrected: number }> {
  const db = getAdminDb();
  const session = await getClassSessionById(params.sessionId);
  if (!session) {
    throw new DomainError("SESSION_NOT_FOUND", "Class session not found", 404);
  }
  if (session.status === "cancelled" || session.status === "rescheduled") {
    throw new DomainError(
      "SESSION_NOT_ELIGIBLE",
      "Attendance cannot be recorded for a cancelled or rescheduled session.",
      400
    );
  }

  // Teachers may only record attendance for their own assigned sessions
  if (params.actorRole === "teacher" && session.teacherId !== params.actorUid) {
    throw new DomainError(
      "TEACHER_SESSION_FORBIDDEN",
      "You can only record attendance for sessions assigned to you.",
      403
    );
  }

  const activeAssignments = await listClassAssignments({
    classGroupId: session.classGroupId,
    activeOnly: true,
  });
  const enrolledStudentIds = new Set(activeAssignments.map((a) => a.studentId));

  for (const entry of params.entries) {
    if (!enrolledStudentIds.has(entry.studentId)) {
      throw new DomainError(
        "STUDENT_NOT_IN_CLASS",
        `Student ${entry.studentId} is not actively assigned to class group ${session.classGroupId}.`,
        400
      );
    }
  }

  const now = nowTimestamp();
  const batch = db.batch();
  let recorded = 0;
  let corrected = 0;

  for (const entry of params.entries) {
    const docId = `${session.id}_${entry.studentId}`;
    const ref = db.collection(COLLECTIONS.attendance).doc(docId);
    const prev = await ref.get();
    if (prev.exists) {
      corrected += 1;
    } else {
      recorded += 1;
    }

    batch.set(
      ref,
      {
        sessionId: session.id,
        classGroupId: session.classGroupId,
        studentId: entry.studentId,
        programId: session.programId,
        teacherId: session.teacherId,
        scheduledDate: session.scheduledDate,
        status: entry.status,
        recordedByUid: params.actorUid,
        recordedAt: prev.exists ? prev.data()?.recordedAt ?? now : now,
        reason: entry.reason ?? "",
        administrativeNote: entry.administrativeNote ?? "",
        updatedAt: now,
      },
      { merge: true }
    );
  }

  await batch.commit();

  await writeAuditLog({
    action: corrected > 0 ? "attendance.corrected" : "attendance.recorded",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.attendance,
    targetId: session.id,
    summary: `Saved attendance for session ${session.id} (${recorded} new, ${corrected} corrected)`,
    metadata: {
      classGroupId: session.classGroupId,
      recorded,
      corrected,
    },
  });

  return { recorded, corrected };
}

export async function getStudentAttendanceWithSummary(
  studentId: string
): Promise<{ records: AttendanceDocument[]; summary: AttendanceSummary }> {
  const db = getAdminDb();
  const records = await listAttendance({ studentId });

  const sessionStatusById = new Map<string, ClassSessionStatus>();
  const uniqueSessionIds = Array.from(new Set(records.map((r) => r.sessionId)));

  await Promise.all(
    uniqueSessionIds.map(async (sid) => {
      const snap = await db.collection(COLLECTIONS.classSessions).doc(sid).get();
      if (snap.exists) {
        sessionStatusById.set(
          sid,
          (snap.data()?.status as ClassSessionStatus) ?? "scheduled"
        );
      }
    })
  );

  const summary = calculateAttendanceSummary(records, sessionStatusById);
  return { records, summary };
}
