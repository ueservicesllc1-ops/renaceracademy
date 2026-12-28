import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { nowTimestamp, toIsoString } from "@/lib/firebase/timestamps";
import type { UserRole } from "@/lib/auth/roles";
import type { AcademicLevelId, Modality } from "@/lib/db/models";
import type {
  ClassAssignmentDocument,
  ClassAssignmentStatus,
  ClassGroupDocument,
  ClassGroupStatus,
} from "@/lib/db/operations-models";
import { DomainError } from "@/lib/db/errors";
import { writeAuditLog } from "./audit-logs.repository";
import { createInAppNotification } from "./notifications.repository";
import { listSchedules } from "./schedules.repository";
import { detectStudentScheduleOverlap } from "@/lib/operations/academic-operations-engine";
import {
  getStudentOnboarding,
  updateOnboardingTask,
} from "./admissions-lifecycle.repository";

function mapClassGroup(
  id: string,
  d: Record<string, unknown>
): ClassGroupDocument {
  return {
    id,
    code: String(d.code ?? id),
    name: String(d.name ?? ""),
    programId: String(d.programId ?? ""),
    academicLevelId: (d.academicLevelId as AcademicLevelId) ?? "initiation",
    academicPeriodId: String(d.academicPeriodId ?? ""),
    teacherId: String(d.teacherId ?? ""),
    curriculumId: String(d.curriculumId ?? ""),
    modality: (d.modality as Modality) ?? "in_person",
    maxCapacity: Number(d.maxCapacity ?? 10),
    currentEnrolledCount: Number(d.currentEnrolledCount ?? 0),
    status: (d.status as ClassGroupStatus) ?? "draft",
    administrativeDescription: String(d.administrativeDescription ?? ""),
    createdAt: toIsoString(d.createdAt) ?? new Date().toISOString(),
    updatedAt: toIsoString(d.updatedAt) ?? new Date().toISOString(),
  };
}

function mapAssignment(
  id: string,
  d: Record<string, unknown>
): ClassAssignmentDocument {
  return {
    id,
    classGroupId: String(d.classGroupId ?? ""),
    studentId: String(d.studentId ?? ""),
    enrollmentId: String(d.enrollmentId ?? ""),
    programId: String(d.programId ?? ""),
    academicLevelId: (d.academicLevelId as AcademicLevelId) ?? "initiation",
    academicPeriodId: String(d.academicPeriodId ?? ""),
    status: (d.status as ClassAssignmentStatus) ?? "active",
    assignedAt: toIsoString(d.assignedAt) ?? new Date().toISOString(),
    assignedByUid: String(d.assignedByUid ?? ""),
    removedAt: toIsoString(d.removedAt),
    removalReason: typeof d.removalReason === "string" ? d.removalReason : null,
    transferredToClassGroupId:
      typeof d.transferredToClassGroupId === "string"
        ? d.transferredToClassGroupId
        : null,
    updatedAt: toIsoString(d.updatedAt) ?? new Date().toISOString(),
  };
}

export async function listClassGroups(filters?: {
  programId?: string;
  teacherId?: string;
  academicPeriodId?: string;
  status?: ClassGroupStatus;
  search?: string;
}): Promise<ClassGroupDocument[]> {
  const db = getAdminDb();
  let query: FirebaseFirestore.Query = db.collection(COLLECTIONS.classGroups);
  if (filters?.programId) query = query.where("programId", "==", filters.programId);
  if (filters?.teacherId) query = query.where("teacherId", "==", filters.teacherId);
  if (filters?.academicPeriodId) {
    query = query.where("academicPeriodId", "==", filters.academicPeriodId);
  }
  if (filters?.status) query = query.where("status", "==", filters.status);

  const snap = await query.orderBy("createdAt", "desc").get();
  let items = snap.docs.map((doc) => mapClassGroup(doc.id, doc.data()));
  if (filters?.search?.trim()) {
    const q = filters.search.trim().toLowerCase();
    items = items.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        c.programId.toLowerCase().includes(q)
    );
  }
  return items;
}

export async function getClassGroupById(
  id: string
): Promise<ClassGroupDocument | null> {
  const db = getAdminDb();
  const snap = await db.collection(COLLECTIONS.classGroups).doc(id).get();
  if (!snap.exists) return null;
  return mapClassGroup(snap.id, snap.data() ?? {});
}

export async function createClassGroupAuthorized(params: {
  actorUid: string;
  actorRole: UserRole;
  code: string;
  name: string;
  programId: string;
  academicLevelId: AcademicLevelId;
  academicPeriodId: string;
  teacherId: string;
  curriculumId: string;
  modality: Modality;
  maxCapacity: number;
  status: ClassGroupStatus;
  administrativeDescription: string;
}): Promise<ClassGroupDocument> {
  const db = getAdminDb();
  const normalizedCode = params.code.trim().toUpperCase();

  const [programSnap, periodSnap, teacherSnap, curriculumSnap, dupCode] =
    await Promise.all([
      db.collection(COLLECTIONS.programs).doc(params.programId).get(),
      db.collection(COLLECTIONS.academicPeriods).doc(params.academicPeriodId).get(),
      db.collection(COLLECTIONS.teachers).doc(params.teacherId).get(),
      db.collection(COLLECTIONS.curriculum).doc(params.curriculumId).get(),
      db
        .collection(COLLECTIONS.classGroups)
        .where("code", "==", normalizedCode)
        .limit(1)
        .get(),
    ]);

  if (!dupCode.empty) {
    throw new DomainError(
      "DUPLICATE_CLASS_CODE",
      `Class code ${normalizedCode} already exists.`,
      409
    );
  }
  if (!programSnap.exists || programSnap.data()?.status !== "active") {
    throw new DomainError(
      "INACTIVE_OR_MISSING_PROGRAM",
      "Class group must belong to an active academic program.",
      400
    );
  }
  if (!periodSnap.exists || periodSnap.data()?.status === "cancelled") {
    throw new DomainError(
      "INVALID_ACADEMIC_PERIOD",
      "Selected academic period is missing or cancelled.",
      400
    );
  }
  if (!teacherSnap.exists) {
    throw new DomainError("TEACHER_NOT_FOUND", "Assigned teacher not found.", 404);
  }
  const teacherData = teacherSnap.data() ?? {};
  if (
    teacherData.accountStatus !== "active" ||
    teacherData.employmentStatus !== "active"
  ) {
    throw new DomainError(
      "TEACHER_INACTIVE",
      "Assigned teacher must have an active account and employment status.",
      400
    );
  }
  const assignedPrograms: string[] = Array.isArray(teacherData.assignedProgramIds)
    ? teacherData.assignedProgramIds
    : [];
  if (!assignedPrograms.includes(params.programId)) {
    throw new DomainError(
      "TEACHER_PROGRAM_MISMATCH",
      "Selected teacher is not authorized to teach this academic program.",
      400
    );
  }
  if (!curriculumSnap.exists) {
    throw new DomainError(
      "CURRICULUM_NOT_FOUND",
      "Selected curriculum does not exist.",
      404
    );
  }
  const curData = curriculumSnap.data() ?? {};
  if (
    curData.programId !== params.programId ||
    curData.academicLevelId !== params.academicLevelId
  ) {
    throw new DomainError(
      "CURRICULUM_MISMATCH",
      "Selected curriculum must match the class program and academic level.",
      400
    );
  }

  const ref = db.collection(COLLECTIONS.classGroups).doc();
  const now = nowTimestamp();
  const data = {
    code: normalizedCode,
    name: params.name.trim(),
    programId: params.programId,
    academicLevelId: params.academicLevelId,
    academicPeriodId: params.academicPeriodId,
    teacherId: params.teacherId,
    curriculumId: params.curriculumId,
    modality: params.modality,
    maxCapacity: params.maxCapacity,
    currentEnrolledCount: 0,
    status: params.status,
    administrativeDescription: params.administrativeDescription,
    createdAt: now,
    updatedAt: now,
  };

  await ref.set(data);

  await Promise.all([
    writeAuditLog({
      action: "class.created",
      actorUid: params.actorUid,
      actorRole: params.actorRole,
      targetCollection: COLLECTIONS.classGroups,
      targetId: ref.id,
      summary: `Created class group ${params.name} (${normalizedCode})`,
      metadata: {
        programId: params.programId,
        teacherId: params.teacherId,
        maxCapacity: params.maxCapacity,
      },
    }),
    createInAppNotification({
      recipientUid: params.teacherId,
      type: "teacher.assignment_changed",
      title: "Assigned to Class Group",
      message: `You have been assigned to teach ${params.name} (${normalizedCode}).`,
      relatedEntityType: "classGroups",
      relatedEntityId: ref.id,
    }),
  ]);

  return mapClassGroup(ref.id, data);
}

export async function updateClassGroupAuthorized(params: {
  actorUid: string;
  actorRole: UserRole;
  classGroupId: string;
  updates: Partial<{
    name: string;
    teacherId: string;
    curriculumId: string;
    modality: Modality;
    maxCapacity: number;
    status: ClassGroupStatus;
    administrativeDescription: string;
  }>;
}): Promise<ClassGroupDocument> {
  const db = getAdminDb();
  const existing = await getClassGroupById(params.classGroupId);
  if (!existing) {
    throw new DomainError("CLASS_NOT_FOUND", "Class group not found", 404);
  }

  if (
    params.updates.maxCapacity !== undefined &&
    params.updates.maxCapacity < existing.currentEnrolledCount
  ) {
    throw new DomainError(
      "CAPACITY_BELOW_ENROLLED",
      "Maximum capacity cannot be lower than current enrolled students.",
      400
    );
  }

  await db
    .collection(COLLECTIONS.classGroups)
    .doc(params.classGroupId)
    .update({ ...params.updates, updatedAt: nowTimestamp() });

  await writeAuditLog({
    action: "class.updated",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.classGroups,
    targetId: params.classGroupId,
    summary: `Updated class group ${existing.code}`,
    metadata: { changedFields: Object.keys(params.updates) },
  });

  if (
    params.updates.teacherId &&
    params.updates.teacherId !== existing.teacherId
  ) {
    await createInAppNotification({
      recipientUid: params.updates.teacherId,
      type: "teacher.assignment_changed",
      title: "Teacher Assignment Updated",
      message: `You are now the assigned teacher for ${existing.name} (${existing.code}).`,
      relatedEntityType: "classGroups",
      relatedEntityId: params.classGroupId,
    });
  }

  const refreshed = await getClassGroupById(params.classGroupId);
  return refreshed ?? existing;
}

export async function listClassAssignments(filters?: {
  classGroupId?: string;
  studentId?: string;
  activeOnly?: boolean;
}): Promise<ClassAssignmentDocument[]> {
  const db = getAdminDb();
  let query: FirebaseFirestore.Query = db.collection(COLLECTIONS.classAssignments);
  if (filters?.classGroupId) {
    query = query.where("classGroupId", "==", filters.classGroupId);
  }
  if (filters?.studentId) {
    query = query.where("studentId", "==", filters.studentId);
  }
  if (filters?.activeOnly) {
    query = query.where("status", "==", "active");
  }
  const snap = await query.orderBy("assignedAt", "desc").get();
  return snap.docs.map((doc) => mapAssignment(doc.id, doc.data()));
}

/**
 * Transactional student assignment to a class group with strict compatibility,
 * capacity, and duplicate guards.
 */
export async function assignStudentToClassAuthorized(params: {
  actorUid: string;
  actorRole: UserRole;
  classGroupId: string;
  studentId: string;
  enrollmentId: string;
}): Promise<ClassAssignmentDocument> {
  const db = getAdminDb();
  const assignmentId = `${params.classGroupId}_${params.studentId}_${Date.now()}`;

  // Scheduling integrity: prevent incompatible student schedule overlaps
  const [targetSchedules, activeStudentAssignments] = await Promise.all([
    listSchedules({ classGroupId: params.classGroupId, status: "active" }),
    listClassAssignments({ studentId: params.studentId, activeOnly: true }),
  ]);
  if (targetSchedules.length > 0 && activeStudentAssignments.length > 0) {
    const otherClassIds = activeStudentAssignments
      .map((a) => a.classGroupId)
      .filter((cid) => cid !== params.classGroupId);
    const otherSchedulesNested = await Promise.all(
      otherClassIds.map((cid) =>
        listSchedules({ classGroupId: cid, status: "active" })
      )
    );
    const overlap = detectStudentScheduleOverlap(
      targetSchedules,
      otherSchedulesNested.flat()
    );
    if (overlap.hasOverlap) {
      throw new DomainError(
        "STUDENT_SCHEDULE_OVERLAP",
        `Student already has an overlapping class schedule in class ${overlap.conflictingClassGroupId}.`,
        409
      );
    }
  }

  const created = await db.runTransaction(async (tx) => {
    const classRef = db.collection(COLLECTIONS.classGroups).doc(params.classGroupId);
    const studentRef = db.collection(COLLECTIONS.students).doc(params.studentId);
    const enrollRef = db.collection(COLLECTIONS.enrollments).doc(params.enrollmentId);

    const [classSnap, studentSnap, enrollSnap, existingActiveSnap] =
      await Promise.all([
        tx.get(classRef),
        tx.get(studentRef),
        tx.get(enrollRef),
        tx.get(
          db
            .collection(COLLECTIONS.classAssignments)
            .where("classGroupId", "==", params.classGroupId)
            .where("studentId", "==", params.studentId)
            .where("status", "==", "active")
            .limit(1)
        ),
      ]);

    if (!classSnap.exists) {
      throw new DomainError("CLASS_NOT_FOUND", "Class group not found", 404);
    }
    if (!studentSnap.exists) {
      throw new DomainError("STUDENT_NOT_FOUND", "Student not found", 404);
    }
    if (!enrollSnap.exists) {
      throw new DomainError("ENROLLMENT_NOT_FOUND", "Enrollment not found", 404);
    }
    if (!existingActiveSnap.empty) {
      throw new DomainError(
        "DUPLICATE_CLASS_ASSIGNMENT",
        "Student is already actively assigned to this class group.",
        409
      );
    }

    const cls = mapClassGroup(classSnap.id, classSnap.data() ?? {});
    const stu = studentSnap.data() ?? {};
    const enr = enrollSnap.data() ?? {};

    if (stu.accountStatus !== "active") {
      throw new DomainError(
        "STUDENT_INACTIVE",
        "Student account must be active to be assigned to a class.",
        400
      );
    }
    if (enr.studentId !== params.studentId) {
      throw new DomainError(
        "ENROLLMENT_STUDENT_MISMATCH",
        "Enrollment does not belong to the selected student.",
        400
      );
    }
    if (enr.enrollmentStatus !== "active" && enr.enrollmentStatus !== "approved") {
      throw new DomainError(
        "ENROLLMENT_NOT_ACTIVE",
        "Student must have an active or approved academic enrollment.",
        400
      );
    }
    if (enr.programId !== cls.programId) {
      throw new DomainError(
        "PROGRAM_MISMATCH",
        "Enrollment program does not match class group program.",
        400
      );
    }
    if (enr.academicLevelId !== cls.academicLevelId) {
      throw new DomainError(
        "LEVEL_MISMATCH",
        "Enrollment academic level does not match class group level.",
        400
      );
    }
    if (
      enr.academicPeriodId &&
      enr.academicPeriodId !== cls.academicPeriodId
    ) {
      throw new DomainError(
        "PERIOD_MISMATCH",
        "Enrollment academic period does not match class group period.",
        400
      );
    }
    if (cls.currentEnrolledCount >= cls.maxCapacity) {
      throw new DomainError(
        "CLASS_CAPACITY_EXCEEDED",
        "This class group has reached maximum student capacity.",
        409
      );
    }

    const now = nowTimestamp();
    const assignmentData = {
      classGroupId: cls.id,
      studentId: params.studentId,
      enrollmentId: params.enrollmentId,
      programId: cls.programId,
      academicLevelId: cls.academicLevelId,
      academicPeriodId: cls.academicPeriodId,
      status: "active" as ClassAssignmentStatus,
      assignedAt: now,
      assignedByUid: params.actorUid,
      removedAt: null,
      removalReason: null,
      transferredToClassGroupId: null,
      updatedAt: now,
    };

    const nextCount = cls.currentEnrolledCount + 1;
    tx.set(db.collection(COLLECTIONS.classAssignments).doc(assignmentId), assignmentData);
    tx.update(classRef, {
      currentEnrolledCount: nextCount,
      status: nextCount >= cls.maxCapacity ? "full" : cls.status,
      updatedAt: now,
    });
    tx.update(db.collection(COLLECTIONS.teachers).doc(cls.teacherId), {
      assignedStudentIds: FieldValue.arrayUnion(params.studentId),
      updatedAt: now,
    });
    tx.update(studentRef, {
      assignedTeacherIds: FieldValue.arrayUnion(cls.teacherId),
      updatedAt: now,
    });

    return { cls, assignment: mapAssignment(assignmentId, assignmentData) };
  });

  await Promise.all([
    writeAuditLog({
      action: "class.student_assigned",
      actorUid: params.actorUid,
      actorRole: params.actorRole,
      targetCollection: COLLECTIONS.classAssignments,
      targetId: assignmentId,
      summary: `Assigned student ${params.studentId} to class ${created.cls.code}`,
      metadata: {
        classGroupId: params.classGroupId,
        studentId: params.studentId,
        enrollmentId: params.enrollmentId,
      },
    }),
    createInAppNotification({
      recipientUid: params.studentId,
      type: "class.student_assigned",
      title: "Assigned to Class",
      message: `You have been assigned to ${created.cls.name} (${created.cls.code}).`,
      relatedEntityType: "classGroups",
      relatedEntityId: params.classGroupId,
    }),
  ]);

  // Onboarding-to-Class Placement Bridge: mark class_assigned automatically if onboarding exists
  const onboarding = await getStudentOnboarding(params.studentId).catch(() => null);
  const classTask = onboarding?.tasks.find((t) => t.key === "class_assigned");
  if (onboarding && classTask && !classTask.completed) {
    await updateOnboardingTask({
      studentId: params.studentId,
      taskKey: "class_assigned",
      completed: true,
      notes: `Automatically completed upon assignment to class ${created.cls.code}`,
      actorUid: params.actorUid,
      actorRole: params.actorRole,
    }).catch(() => undefined);
  }

  return created.assignment;
}

export async function removeOrTransferStudentAuthorized(params: {
  actorUid: string;
  actorRole: UserRole;
  assignmentId: string;
  action: "remove" | "transfer";
  reason: string;
  targetClassGroupId?: string;
}): Promise<{ previous: ClassAssignmentDocument; next?: ClassAssignmentDocument }> {
  const db = getAdminDb();
  const ref = db.collection(COLLECTIONS.classAssignments).doc(params.assignmentId);
  const snap = await ref.get();
  if (!snap.exists) {
    throw new DomainError("ASSIGNMENT_NOT_FOUND", "Class assignment not found", 404);
  }
  const existing = mapAssignment(snap.id, snap.data() ?? {});
  if (existing.status !== "active") {
    throw new DomainError(
      "ASSIGNMENT_NOT_ACTIVE",
      "Only active class assignments can be removed or transferred.",
      400
    );
  }

  let nextAssignment: ClassAssignmentDocument | undefined;
  if (params.action === "transfer") {
    if (!params.targetClassGroupId) {
      throw new DomainError(
        "TARGET_CLASS_REQUIRED",
        "targetClassGroupId is required for a transfer.",
        400
      );
    }
    nextAssignment = await assignStudentToClassAuthorized({
      actorUid: params.actorUid,
      actorRole: params.actorRole,
      classGroupId: params.targetClassGroupId,
      studentId: existing.studentId,
      enrollmentId: existing.enrollmentId,
    });
  }

  const now = nowTimestamp();
  const newStatus: ClassAssignmentStatus =
    params.action === "transfer" ? "transferred" : "removed";

  await db.runTransaction(async (tx) => {
    const classRef = db.collection(COLLECTIONS.classGroups).doc(existing.classGroupId);
    const classSnap = await tx.get(classRef);
    tx.update(ref, {
      status: newStatus,
      removedAt: now,
      removalReason: params.reason,
      transferredToClassGroupId: params.targetClassGroupId ?? null,
      updatedAt: now,
    });
    if (classSnap.exists) {
      const currentCount = Number(classSnap.data()?.currentEnrolledCount ?? 0);
      const nextCount = Math.max(0, currentCount - 1);
      tx.update(classRef, {
        currentEnrolledCount: nextCount,
        status:
          classSnap.data()?.status === "full" ? "open" : classSnap.data()?.status,
        updatedAt: now,
      });
    }
  });

  await writeAuditLog({
    action:
      params.action === "transfer"
        ? "class.student_transferred"
        : "class.student_removed",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.classAssignments,
    targetId: params.assignmentId,
    summary:
      params.action === "transfer"
        ? `Transferred student ${existing.studentId} to class ${params.targetClassGroupId}`
        : `Removed student ${existing.studentId} from class ${existing.classGroupId}`,
    metadata: {
      reason: params.reason,
      targetClassGroupId: params.targetClassGroupId ?? null,
    },
  });

  if (params.action === "transfer" && params.targetClassGroupId) {
    await createInAppNotification({
      recipientUid: existing.studentId,
      type: "class.student_transferred",
      title: "Class Transfer Completed",
      message: `Your class assignment has been transferred. Reason: ${params.reason}`,
      relatedEntityType: "classGroups",
      relatedEntityId: params.targetClassGroupId,
    });
  }

  const updatedSnap = await ref.get();
  return {
    previous: mapAssignment(updatedSnap.id, updatedSnap.data() ?? {}),
    next: nextAssignment,
  };
}
