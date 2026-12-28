import { getAdminDb } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { nowTimestamp, toIsoString } from "@/lib/firebase/timestamps";
import type {
  AcademicLevelId,
  EnrollmentDocument,
  EnrollmentStatus,
  Modality,
  PaginationOptions,
  PaymentStatus,
} from "@/lib/db/models";
import { DomainError } from "@/lib/db/errors";
import { writeAuditLog } from "./audit-logs.repository";
import type { UserRole } from "@/lib/auth/roles";

function mapEnrollmentDoc(
  id: string,
  d: Record<string, unknown>
): EnrollmentDocument {
  return {
    id,
    studentId: String(d.studentId ?? ""),
    programId: String(d.programId ?? ""),
    academicLevelId: (d.academicLevelId as AcademicLevelId) ?? "initiation",
    modality: (d.modality as Modality) ?? "in_person",
    enrollmentDate: toIsoString(d.enrollmentDate) ?? new Date().toISOString(),
    academicPeriodId:
      typeof d.academicPeriodId === "string" ? d.academicPeriodId : null,
    enrollmentStatus: (d.enrollmentStatus as EnrollmentStatus) ?? "pending",
    paymentStatus: (d.paymentStatus as PaymentStatus) ?? "unpaid",
    notes: String(d.notes ?? ""),
    createdAt: toIsoString(d.createdAt) ?? new Date().toISOString(),
    updatedAt: toIsoString(d.updatedAt) ?? new Date().toISOString(),
  };
}

export async function getEnrollmentById(
  id: string
): Promise<EnrollmentDocument | null> {
  const db = getAdminDb();
  const snap = await db.collection(COLLECTIONS.enrollments).doc(id).get();
  if (!snap.exists) return null;
  return mapEnrollmentDoc(snap.id, snap.data() ?? {});
}

export async function listEnrollmentsByStudent(
  studentId: string
): Promise<EnrollmentDocument[]> {
  const db = getAdminDb();
  const snap = await db
    .collection(COLLECTIONS.enrollments)
    .where("studentId", "==", studentId)
    .orderBy("createdAt", "desc")
    .get();
  return snap.docs.map((doc) => mapEnrollmentDoc(doc.id, doc.data()));
}

export async function listEnrollments(
  options: PaginationOptions & {
    studentId?: string;
    programId?: string;
    status?: EnrollmentStatus;
  } = {}
): Promise<{ items: EnrollmentDocument[]; nextCursor: string | null }> {
  const db = getAdminDb();
  const pageLimit = Math.min(Math.max(options.limit ?? 20, 1), 50);

  let query: FirebaseFirestore.Query = db.collection(COLLECTIONS.enrollments);
  if (options.studentId) {
    query = query.where("studentId", "==", options.studentId);
  }
  if (options.programId) {
    query = query.where("programId", "==", options.programId);
  }
  if (options.status) {
    query = query.where("enrollmentStatus", "==", options.status);
  }

  query = query.orderBy("createdAt", "desc").limit(pageLimit + 1);

  if (options.startAfterId) {
    const cursor = await db
      .collection(COLLECTIONS.enrollments)
      .doc(options.startAfterId)
      .get();
    if (cursor.exists) {
      query = query.startAfter(cursor);
    }
  }

  const snap = await query.get();
  const hasMore = snap.docs.length > pageLimit;
  const docs = hasMore ? snap.docs.slice(0, pageLimit) : snap.docs;

  return {
    items: docs.map((doc) => mapEnrollmentDoc(doc.id, doc.data())),
    nextCursor: hasMore ? docs[docs.length - 1]?.id ?? null : null,
  };
}

/**
 * Prevents duplicate active/pending enrollments for the same student and program.
 * Always initializes paymentStatus as "unpaid" (never marked paid without verified payment).
 */
export async function createPendingEnrollment(params: {
  actorUid: string;
  actorRole: UserRole;
  studentId: string;
  programId: string;
  academicLevelId: AcademicLevelId;
  modality: Modality;
  academicPeriodId?: string | null;
  enrollmentStatus?: EnrollmentStatus;
  notes?: string;
}): Promise<EnrollmentDocument> {
  const db = getAdminDb();

  // Check duplicate active or pending enrollment for same student + program
  const existingSnap = await db
    .collection(COLLECTIONS.enrollments)
    .where("studentId", "==", params.studentId)
    .where("programId", "==", params.programId)
    .get();

  const hasConflict = existingSnap.docs.some((doc) => {
    const st = String(doc.data().enrollmentStatus ?? "");
    return st === "active" || st === "pending" || st === "approved";
  });

  if (hasConflict) {
    throw new DomainError(
      "DUPLICATE_ACTIVE_ENROLLMENT",
      "This student already has an active or pending enrollment in the selected program.",
      409
    );
  }

  const ref = db.collection(COLLECTIONS.enrollments).doc();
  const now = nowTimestamp();
  const status: EnrollmentStatus = params.enrollmentStatus ?? "pending";

  const data = {
    studentId: params.studentId,
    programId: params.programId,
    academicLevelId: params.academicLevelId,
    modality: params.modality,
    enrollmentDate: now,
    academicPeriodId: params.academicPeriodId ?? null,
    enrollmentStatus: status,
    paymentStatus: "unpaid" as PaymentStatus,
    notes: params.notes ?? "",
    createdAt: now,
    updatedAt: now,
  };

  await ref.set(data);

  // Sync student's program list and current level if student doc exists
  const studentRef = db.collection(COLLECTIONS.students).doc(params.studentId);
  const studentSnap = await studentRef.get();
  if (studentSnap.exists) {
    const currentPrograms: string[] = Array.isArray(
      studentSnap.data()?.academicProgramIds
    )
      ? studentSnap.data()?.academicProgramIds
      : [];
    const nextPrograms = currentPrograms.includes(params.programId)
      ? currentPrograms
      : [...currentPrograms, params.programId];

    await studentRef.update({
      academicProgramIds: nextPrograms,
      currentAcademicLevel: params.academicLevelId,
      enrollmentStatus: status,
      updatedAt: now,
    });
  }

  await writeAuditLog({
    action: "student.enrollment_changed",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.enrollments,
    targetId: ref.id,
    summary: `Created ${status} enrollment for student ${params.studentId} in ${params.programId}`,
    metadata: {
      studentId: params.studentId,
      programId: params.programId,
      enrollmentStatus: status,
      paymentStatus: "unpaid",
    },
  });

  return mapEnrollmentDoc(ref.id, data);
}

export async function updateEnrollmentAuthorized(params: {
  actorUid: string;
  actorRole: UserRole;
  enrollmentId: string;
  updates: {
    enrollmentStatus: EnrollmentStatus;
    academicLevelId?: AcademicLevelId;
    modality?: Modality;
    notes?: string;
  };
}): Promise<EnrollmentDocument> {
  const db = getAdminDb();
  const existing = await getEnrollmentById(params.enrollmentId);
  if (!existing) {
    throw new DomainError("ENROLLMENT_NOT_FOUND", "Enrollment record not found", 404);
  }

  const now = nowTimestamp();
  const patch: Record<string, unknown> = {
    enrollmentStatus: params.updates.enrollmentStatus,
    updatedAt: now,
  };
  if (params.updates.academicLevelId) {
    patch.academicLevelId = params.updates.academicLevelId;
  }
  if (params.updates.modality) patch.modality = params.updates.modality;
  if (params.updates.notes !== undefined) patch.notes = params.updates.notes;

  await db.collection(COLLECTIONS.enrollments).doc(params.enrollmentId).update(patch);

  await writeAuditLog({
    action: "student.enrollment_changed",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.enrollments,
    targetId: params.enrollmentId,
    summary: `Updated enrollment ${params.enrollmentId} from ${existing.enrollmentStatus} to ${params.updates.enrollmentStatus}`,
    metadata: {
      previousStatus: existing.enrollmentStatus,
      newStatus: params.updates.enrollmentStatus,
    },
  });

  const refreshed = await getEnrollmentById(params.enrollmentId);
  return refreshed ?? existing;
}
