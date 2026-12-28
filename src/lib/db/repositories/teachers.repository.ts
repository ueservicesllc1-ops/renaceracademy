import crypto from "crypto";
import { getAdminAuth, getAdminDb } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { nowTimestamp, toIsoString } from "@/lib/firebase/timestamps";
import type { AccountStatus, UserRole } from "@/lib/auth/roles";
import type {
  Modality,
  PaginationOptions,
  TeacherDocument,
} from "@/lib/db/models";
import { DomainError } from "@/lib/db/errors";
import { writeAuditLog } from "./audit-logs.repository";

function mapTeacherDoc(
  id: string,
  d: Record<string, unknown>
): TeacherDocument {
  const firstName = String(d.firstName ?? "");
  const lastName = String(d.lastName ?? "");
  const fullName =
    String(d.fullName ?? "").trim() || `${firstName} ${lastName}`.trim();

  return {
    id,
    userId: String(d.userId ?? id),
    teacherCode: String(d.teacherCode ?? ""),
    firstName,
    lastName,
    fullName,
    email: String(d.email ?? ""),
    phone: typeof d.phone === "string" ? d.phone : null,
    photoURL: typeof d.photoURL === "string" ? d.photoURL : null,
    specialties: Array.isArray(d.specialties) ? d.specialties.map(String) : [],
    biography: String(d.biography ?? ""),
    qualifications: String(d.qualifications ?? ""),
    languages: Array.isArray(d.languages)
      ? (d.languages.filter((l) => l === "es" || l === "en") as Array<"es" | "en">)
      : ["es"],
    modality: (d.modality as Modality) ?? "hybrid",
    employmentStatus:
      (d.employmentStatus as TeacherDocument["employmentStatus"]) ?? "active",
    accountStatus: (d.accountStatus as AccountStatus) ?? "active",
    assignedProgramIds: Array.isArray(d.assignedProgramIds)
      ? d.assignedProgramIds.map(String)
      : [],
    assignedStudentIds: Array.isArray(d.assignedStudentIds)
      ? d.assignedStudentIds.map(String)
      : [],
    notes: String(d.notes ?? ""),
    createdAt: toIsoString(d.createdAt) ?? new Date().toISOString(),
    updatedAt: toIsoString(d.updatedAt) ?? new Date().toISOString(),
  };
}

export async function getTeacherById(
  teacherId: string
): Promise<TeacherDocument | null> {
  const db = getAdminDb();
  const snap = await db.collection(COLLECTIONS.teachers).doc(teacherId).get();
  if (!snap.exists) return null;
  return mapTeacherDoc(snap.id, snap.data() ?? {});
}

export async function getTeacherByUserId(
  userId: string
): Promise<TeacherDocument | null> {
  const db = getAdminDb();
  const direct = await db.collection(COLLECTIONS.teachers).doc(userId).get();
  if (direct.exists) return mapTeacherDoc(direct.id, direct.data() ?? {});

  const snap = await db
    .collection(COLLECTIONS.teachers)
    .where("userId", "==", userId)
    .limit(1)
    .get();
  if (snap.empty) return null;
  const doc = snap.docs[0];
  return mapTeacherDoc(doc.id, doc.data());
}

export interface ListTeachersQuery extends PaginationOptions {
  search?: string;
  programId?: string;
  employmentStatus?: "pending" | "active" | "inactive";
  accountStatus?: AccountStatus;
}

export async function listTeachers(
  options: ListTeachersQuery = {}
): Promise<{ items: TeacherDocument[]; nextCursor: string | null }> {
  const db = getAdminDb();
  const pageLimit = Math.min(Math.max(options.limit ?? 20, 1), 50);

  let query: FirebaseFirestore.Query = db.collection(COLLECTIONS.teachers);
  if (options.employmentStatus) {
    query = query.where("employmentStatus", "==", options.employmentStatus);
  }
  if (options.accountStatus) {
    query = query.where("accountStatus", "==", options.accountStatus);
  }
  if (options.programId) {
    query = query.where("assignedProgramIds", "array-contains", options.programId);
  }

  query = query.orderBy("createdAt", "desc").limit(pageLimit + 1);

  if (options.startAfterId) {
    const cursor = await db
      .collection(COLLECTIONS.teachers)
      .doc(options.startAfterId)
      .get();
    if (cursor.exists) {
      query = query.startAfter(cursor);
    }
  }

  const snap = await query.get();
  const hasMore = snap.docs.length > pageLimit;
  const docs = hasMore ? snap.docs.slice(0, pageLimit) : snap.docs;
  let items = docs.map((doc) => mapTeacherDoc(doc.id, doc.data()));

  if (options.search?.trim()) {
    const q = options.search.trim().toLowerCase();
    items = items.filter(
      (t) =>
        t.fullName.toLowerCase().includes(q) ||
        t.email.toLowerCase().includes(q) ||
        t.teacherCode.toLowerCase().includes(q)
    );
  }

  return {
    items,
    nextCursor: hasMore ? docs[docs.length - 1]?.id ?? null : null,
  };
}

export async function createTeacherAuthorized(params: {
  actorUid: string;
  actorRole: UserRole;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string | null;
  biography: string;
  qualifications: string;
  specialties: string[];
  assignedProgramIds: string[];
  languages: Array<"es" | "en">;
  modality: Modality;
  notes: string;
}): Promise<{ teacher: TeacherDocument; inviteLink: string | null }> {
  const auth = getAdminAuth();
  const db = getAdminDb();
  const email = params.email.trim().toLowerCase();
  const fullName = `${params.firstName.trim()} ${params.lastName.trim()}`.trim();

  const dupSnap = await db
    .collection(COLLECTIONS.teachers)
    .where("email", "==", email)
    .limit(1)
    .get();
  if (!dupSnap.empty) {
    throw new DomainError(
      "DUPLICATE_TEACHER",
      `A teacher profile already exists for ${email}.`,
      409
    );
  }

  let uid: string;
  let inviteLink: string | null = null;
  let existingUser = null;

  try {
    existingUser = await auth.getUserByEmail(email);
  } catch {
    existingUser = null;
  }

  if (existingUser) {
    uid = existingUser.uid;
  } else {
    const randomPassword = crypto.randomBytes(24).toString("base64url");
    const created = await auth.createUser({
      email,
      password: randomPassword,
      displayName: fullName,
      emailVerified: false,
    });
    uid = created.uid;
    try {
      inviteLink = await auth.generatePasswordResetLink(email);
    } catch {
      inviteLink = null;
    }
  }

  // Authoritative server-side role assignment (never trusted from client)
  await auth.setCustomUserClaims(uid, {
    role: "teacher",
    accountStatus: "active",
  });

  const now = nowTimestamp();
  await db
    .collection(COLLECTIONS.users)
    .doc(uid)
    .set(
      {
        uid,
        fullName,
        email,
        phone: params.phone ?? null,
        photoURL: null,
        role: "teacher",
        accountStatus: "active",
        preferredLanguage: params.languages[0] ?? "es",
        emailVerified: Boolean(existingUser?.emailVerified),
        createdAt: now,
        updatedAt: now,
        lastLoginAt: null,
      },
      { merge: true }
    );

  const teacherData = {
    userId: uid,
    teacherCode: `RMA-TCH-${uid.slice(0, 6).toUpperCase()}`,
    firstName: params.firstName.trim(),
    lastName: params.lastName.trim(),
    fullName,
    email,
    phone: params.phone ?? null,
    photoURL: null,
    specialties: params.specialties,
    biography: params.biography,
    qualifications: params.qualifications,
    languages: params.languages,
    modality: params.modality,
    employmentStatus: "active" as const,
    accountStatus: "active" as AccountStatus,
    assignedProgramIds: params.assignedProgramIds,
    assignedStudentIds: [],
    notes: params.notes,
    createdAt: now,
    updatedAt: now,
  };

  await db.collection(COLLECTIONS.teachers).doc(uid).set(teacherData);

  await writeAuditLog({
    action: "teacher.created",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.teachers,
    targetId: uid,
    summary: `Registered teacher ${fullName} (${email})`,
    metadata: { assignedProgramIds: params.assignedProgramIds },
  });

  return { teacher: mapTeacherDoc(uid, teacherData), inviteLink };
}

export async function updateTeacherAuthorized(params: {
  actorUid: string;
  actorRole: UserRole;
  teacherId: string;
  updates: Partial<{
    firstName: string;
    lastName: string;
    phone: string | null;
    biography: string;
    qualifications: string;
    specialties: string[];
    assignedProgramIds: string[];
    languages: Array<"es" | "en">;
    modality: Modality;
    employmentStatus: "pending" | "active" | "inactive";
    accountStatus: AccountStatus;
    notes: string;
  }>;
}): Promise<TeacherDocument> {
  const db = getAdminDb();
  const auth = getAdminAuth();
  const existing = await getTeacherById(params.teacherId);
  if (!existing) {
    throw new DomainError("TEACHER_NOT_FOUND", "Teacher record not found", 404);
  }

  const nextFirst = params.updates.firstName ?? existing.firstName;
  const nextLast = params.updates.lastName ?? existing.lastName;
  const nextFull = `${nextFirst} ${nextLast}`.trim() || existing.fullName;
  const now = nowTimestamp();

  await db.collection(COLLECTIONS.teachers).doc(params.teacherId).update({
    ...params.updates,
    firstName: nextFirst,
    lastName: nextLast,
    fullName: nextFull,
    updatedAt: now,
  });

  if (params.updates.accountStatus) {
    await auth.setCustomUserClaims(existing.userId, {
      role: "teacher",
      accountStatus: params.updates.accountStatus,
    });
    if (
      params.updates.accountStatus === "suspended" ||
      params.updates.accountStatus === "disabled"
    ) {
      await auth.revokeRefreshTokens(existing.userId);
    }
    await db.collection(COLLECTIONS.users).doc(existing.userId).set(
      {
        fullName: nextFull,
        accountStatus: params.updates.accountStatus,
        updatedAt: now,
      },
      { merge: true }
    );
  }

  await writeAuditLog({
    action: "teacher.updated",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.teachers,
    targetId: params.teacherId,
    summary: `Updated teacher profile ${nextFull}`,
    metadata: { changedFields: Object.keys(params.updates) },
  });

  const refreshed = await getTeacherById(params.teacherId);
  return refreshed ?? existing;
}
