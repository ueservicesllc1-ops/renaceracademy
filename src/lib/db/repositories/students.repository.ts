import crypto from "crypto";
import { getAdminAuth, getAdminDb } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { nowTimestamp, toIsoString } from "@/lib/firebase/timestamps";
import type { AccountStatus, UserRole } from "@/lib/auth/roles";
import type {
  AcademicLevelId,
  EnrollmentStatus,
  Modality,
  PaginationOptions,
  StudentDocument,
} from "@/lib/db/models";
import { DomainError } from "@/lib/db/errors";
import { writeAuditLog } from "./audit-logs.repository";

function mapStudentDoc(
  id: string,
  d: Record<string, unknown>
): StudentDocument {
  const firstName = String(d.firstName ?? "");
  const lastName = String(d.lastName ?? "");
  const fullName =
    String(d.fullName ?? "").trim() || `${firstName} ${lastName}`.trim();

  return {
    id,
    userId: String(d.userId ?? id),
    studentCode: String(d.studentCode ?? ""),
    firstName,
    lastName,
    fullName,
    email: String(d.email ?? ""),
    phone: typeof d.phone === "string" ? d.phone : null,
    photoURL: typeof d.photoURL === "string" ? d.photoURL : null,
    address: typeof d.address === "string" ? d.address : null,
    preferredLanguage: d.preferredLanguage === "en" ? "en" : "es",
    dateOfBirth: typeof d.dateOfBirth === "string" ? d.dateOfBirth : null,
    enrollmentStatus: (d.enrollmentStatus as EnrollmentStatus) ?? "pending",
    accountStatus: (d.accountStatus as AccountStatus) ?? "active",
    academicProgramIds: Array.isArray(d.academicProgramIds)
      ? d.academicProgramIds.map(String)
      : [],
    currentAcademicLevel:
      (d.currentAcademicLevel as AcademicLevelId) ?? "initiation",
    modality: (d.modality as Modality) ?? "in_person",
    parentIds: Array.isArray(d.parentIds) ? d.parentIds.map(String) : [],
    assignedTeacherIds: Array.isArray(d.assignedTeacherIds)
      ? d.assignedTeacherIds.map(String)
      : [],
    notes: String(d.notes ?? ""),
    enrollmentDate: toIsoString(d.enrollmentDate),
    createdAt: toIsoString(d.createdAt) ?? new Date().toISOString(),
    updatedAt: toIsoString(d.updatedAt) ?? new Date().toISOString(),
  };
}

export async function getStudentById(
  studentId: string
): Promise<StudentDocument | null> {
  const db = getAdminDb();
  const snap = await db.collection(COLLECTIONS.students).doc(studentId).get();
  if (!snap.exists) return null;
  return mapStudentDoc(snap.id, snap.data() ?? {});
}

export async function getStudentByUserId(
  userId: string
): Promise<StudentDocument | null> {
  const db = getAdminDb();
  const direct = await db.collection(COLLECTIONS.students).doc(userId).get();
  if (direct.exists) {
    return mapStudentDoc(direct.id, direct.data() ?? {});
  }
  const snap = await db
    .collection(COLLECTIONS.students)
    .where("userId", "==", userId)
    .limit(1)
    .get();
  if (snap.empty) return null;
  const doc = snap.docs[0];
  return mapStudentDoc(doc.id, doc.data());
}

export async function createInitialStudentProfile(
  userId: string
): Promise<StudentDocument> {
  const db = getAdminDb();
  const existing = await getStudentByUserId(userId);
  if (existing) return existing;

  const userSnap = await db.collection(COLLECTIONS.users).doc(userId).get();
  const userData = userSnap.data() ?? {};
  const fullName = String(userData.fullName ?? "");
  const [firstName = "", ...rest] = fullName.split(" ");
  const lastName = rest.join(" ");

  const now = nowTimestamp();
  const codeSuffix = userId.slice(0, 6).toUpperCase();
  const data = {
    userId,
    studentCode: `RMA-STU-${codeSuffix}`,
    firstName,
    lastName,
    fullName,
    email: String(userData.email ?? ""),
    phone: typeof userData.phone === "string" ? userData.phone : null,
    photoURL: typeof userData.photoURL === "string" ? userData.photoURL : null,
    address: null,
    preferredLanguage: userData.preferredLanguage === "en" ? "en" : "es",
    dateOfBirth: null,
    enrollmentStatus: "pending" as EnrollmentStatus,
    accountStatus: (userData.accountStatus as AccountStatus) ?? "active",
    academicProgramIds: [],
    currentAcademicLevel: "initiation" as AcademicLevelId,
    modality: "in_person" as Modality,
    parentIds: [],
    assignedTeacherIds: [],
    notes: "",
    enrollmentDate: null,
    createdAt: now,
    updatedAt: now,
  };

  await db.collection(COLLECTIONS.students).doc(userId).set(data);
  return mapStudentDoc(userId, data);
}

export interface ListStudentsQuery extends PaginationOptions {
  search?: string;
  programId?: string;
  levelId?: AcademicLevelId;
  enrollmentStatus?: EnrollmentStatus;
  accountStatus?: AccountStatus;
  sortDir?: "asc" | "desc";
}

export async function listStudents(
  options: ListStudentsQuery = {}
): Promise<{ items: StudentDocument[]; nextCursor: string | null }> {
  const db = getAdminDb();
  const pageLimit = Math.min(Math.max(options.limit ?? 20, 1), 50);

  let query: FirebaseFirestore.Query = db.collection(COLLECTIONS.students);
  if (options.levelId) {
    query = query.where("currentAcademicLevel", "==", options.levelId);
  }
  if (options.enrollmentStatus) {
    query = query.where("enrollmentStatus", "==", options.enrollmentStatus);
  }
  if (options.accountStatus) {
    query = query.where("accountStatus", "==", options.accountStatus);
  }
  if (options.programId) {
    query = query.where("academicProgramIds", "array-contains", options.programId);
  }

  query = query
    .orderBy("createdAt", options.sortDir === "asc" ? "asc" : "desc")
    .limit(pageLimit + 1);

  if (options.startAfterId) {
    const cursor = await db
      .collection(COLLECTIONS.students)
      .doc(options.startAfterId)
      .get();
    if (cursor.exists) {
      query = query.startAfter(cursor);
    }
  }

  const snap = await query.get();
  const hasMore = snap.docs.length > pageLimit;
  const docs = hasMore ? snap.docs.slice(0, pageLimit) : snap.docs;
  let items = docs.map((doc) => mapStudentDoc(doc.id, doc.data()));

  if (options.search?.trim()) {
    const q = options.search.trim().toLowerCase();
    items = items.filter(
      (s) =>
        s.fullName.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        s.studentCode.toLowerCase().includes(q)
    );
  }

  return {
    items,
    nextCursor: hasMore ? docs[docs.length - 1]?.id ?? null : null,
  };
}

export async function createStudentAuthorized(params: {
  actorUid: string;
  actorRole: UserRole;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string | null;
  dateOfBirth?: string | null;
  address?: string | null;
  preferredLanguage: "es" | "en";
  programId: string;
  academicLevelId: AcademicLevelId;
  modality: Modality;
  notes: string;
  accountMode: "link_existing" | "create_invite";
}): Promise<{ student: StudentDocument; inviteLink: string | null }> {
  const auth = getAdminAuth();
  const db = getAdminDb();
  const email = params.email.trim().toLowerCase();
  const fullName = `${params.firstName.trim()} ${params.lastName.trim()}`.trim();

  // Check duplicate student by email
  const dupSnap = await db
    .collection(COLLECTIONS.students)
    .where("email", "==", email)
    .limit(1)
    .get();
  if (!dupSnap.empty) {
    throw new DomainError(
      "DUPLICATE_STUDENT",
      `A student profile already exists for ${email}.`,
      409
    );
  }

  let uid: string;
  let inviteLink: string | null = null;
  let existingAuthUser = null;

  try {
    existingAuthUser = await auth.getUserByEmail(email);
  } catch {
    existingAuthUser = null;
  }

  if (params.accountMode === "link_existing") {
    if (!existingAuthUser) {
      throw new DomainError(
        "ACCOUNT_NOT_FOUND",
        `No registered Firebase Auth account found for ${email}. Choose 'Create & Invite' to provision one.`,
        404
      );
    }
    uid = existingAuthUser.uid;
  } else {
    if (existingAuthUser) {
      throw new DomainError(
        "DUPLICATE_ACCOUNT",
        `An account with ${email} already exists. Switch to 'Link Existing Account' instead.`,
        409
      );
    }
    const randomTempPassword = crypto.randomBytes(24).toString("base64url");
    const created = await auth.createUser({
      email,
      password: randomTempPassword,
      displayName: fullName,
      emailVerified: false,
    });
    uid = created.uid;

    await auth.setCustomUserClaims(uid, {
      role: "student",
      accountStatus: "active",
    });

    try {
      inviteLink = await auth.generatePasswordResetLink(email);
    } catch {
      inviteLink = null;
    }
  }

  const now = nowTimestamp();
  const userRef = db.collection(COLLECTIONS.users).doc(uid);
  const userSnap = await userRef.get();
  if (!userSnap.exists) {
    await userRef.set({
      uid,
      fullName,
      email,
      phone: params.phone ?? null,
      photoURL: null,
      role: "student",
      accountStatus: "active",
      preferredLanguage: params.preferredLanguage,
      emailVerified: Boolean(existingAuthUser?.emailVerified),
      createdAt: now,
      updatedAt: now,
      lastLoginAt: null,
    });
  }

  const studentData = {
    userId: uid,
    studentCode: `RMA-STU-${uid.slice(0, 6).toUpperCase()}`,
    firstName: params.firstName.trim(),
    lastName: params.lastName.trim(),
    fullName,
    email,
    phone: params.phone ?? null,
    photoURL: null,
    address: params.address ?? null,
    preferredLanguage: params.preferredLanguage,
    dateOfBirth: params.dateOfBirth ?? null,
    enrollmentStatus: "pending" as EnrollmentStatus,
    accountStatus: "active" as AccountStatus,
    academicProgramIds: [params.programId],
    currentAcademicLevel: params.academicLevelId,
    modality: params.modality,
    parentIds: [],
    assignedTeacherIds: [],
    notes: params.notes,
    enrollmentDate: now,
    createdAt: now,
    updatedAt: now,
  };

  await db.collection(COLLECTIONS.students).doc(uid).set(studentData);

  await writeAuditLog({
    action: "student.created",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.students,
    targetId: uid,
    summary: `Registered student ${fullName} (${email})`,
    metadata: {
      programId: params.programId,
      academicLevelId: params.academicLevelId,
      accountMode: params.accountMode,
    },
  });

  return { student: mapStudentDoc(uid, studentData), inviteLink };
}

export async function updateStudentAuthorized(params: {
  actorUid: string;
  actorRole: UserRole;
  studentId: string;
  updates: Partial<{
    firstName: string;
    lastName: string;
    phone: string | null;
    dateOfBirth: string | null;
    address: string | null;
    preferredLanguage: "es" | "en";
    academicProgramIds: string[];
    currentAcademicLevel: AcademicLevelId;
    modality: Modality;
    enrollmentStatus: EnrollmentStatus;
    accountStatus: AccountStatus;
    notes: string;
  }>;
}): Promise<StudentDocument> {
  const db = getAdminDb();
  const auth = getAdminAuth();
  const existing = await getStudentById(params.studentId);
  if (!existing) {
    throw new DomainError("STUDENT_NOT_FOUND", "Student record not found", 404);
  }

  const nextFirst = params.updates.firstName ?? existing.firstName;
  const nextLast = params.updates.lastName ?? existing.lastName;
  const nextFull = `${nextFirst} ${nextLast}`.trim() || existing.fullName;
  const now = nowTimestamp();

  const patch: Record<string, unknown> = {
    ...params.updates,
    firstName: nextFirst,
    lastName: nextLast,
    fullName: nextFull,
    updatedAt: now,
  };

  await db.collection(COLLECTIONS.students).doc(params.studentId).update(patch);

  // Sync user status/name when updated
  const userPatch: Record<string, unknown> = {
    fullName: nextFull,
    updatedAt: now,
  };
  if (params.updates.accountStatus) {
    userPatch.accountStatus = params.updates.accountStatus;
    await auth.setCustomUserClaims(existing.userId, {
      role: "student",
      accountStatus: params.updates.accountStatus,
    });
    if (
      params.updates.accountStatus === "suspended" ||
      params.updates.accountStatus === "disabled"
    ) {
      await auth.revokeRefreshTokens(existing.userId);
    }
  }

  await db
    .collection(COLLECTIONS.users)
    .doc(existing.userId)
    .set(userPatch, { merge: true });

  await writeAuditLog({
    action: "student.updated",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.students,
    targetId: params.studentId,
    summary: `Updated student profile ${nextFull}`,
    metadata: {
      changedFields: Object.keys(params.updates),
      previousStatus: existing.accountStatus,
      newStatus: params.updates.accountStatus ?? existing.accountStatus,
    },
  });

  const refreshed = await getStudentById(params.studentId);
  return refreshed ?? existing;
}
