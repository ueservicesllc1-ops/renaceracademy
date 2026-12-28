import { getAdminAuth, getAdminDb } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { nowTimestamp, toIsoString } from "@/lib/firebase/timestamps";
import {
  isValidRole,
  type AccountStatus,
  type PublicRegistrationRole,
  type UserRole,
} from "@/lib/auth/roles";
import type { PaginationOptions, UserDocument } from "@/lib/db/models";
import { DomainError } from "@/lib/db/errors";
import { writeAuditLog } from "./audit-logs.repository";

function mapUserDoc(
  uid: string,
  data: Record<string, unknown>
): UserDocument {
  const role: UserRole = isValidRole(data.role) ? data.role : "student";
  const status = (data.accountStatus as AccountStatus) ?? "pending";
  return {
    uid,
    fullName: String(data.fullName ?? ""),
    email: String(data.email ?? ""),
    phone: typeof data.phone === "string" ? data.phone : null,
    photoURL: typeof data.photoURL === "string" ? data.photoURL : null,
    role,
    accountStatus: status,
    preferredLanguage: data.preferredLanguage === "en" ? "en" : "es",
    emailVerified: Boolean(data.emailVerified),
    mustChangePassword: Boolean(data.mustChangePassword),
    createdAt: toIsoString(data.createdAt) ?? new Date().toISOString(),
    updatedAt: toIsoString(data.updatedAt) ?? new Date().toISOString(),
    lastLoginAt: toIsoString(data.lastLoginAt),
  };
}

export async function getUserByUid(uid: string): Promise<UserDocument | null> {
  const db = getAdminDb();
  const snap = await db.collection(COLLECTIONS.users).doc(uid).get();
  if (!snap.exists) return null;
  return mapUserDoc(snap.id, snap.data() ?? {});
}

export async function countActiveSuperAdmins(): Promise<number> {
  const db = getAdminDb();
  const snap = await db
    .collection(COLLECTIONS.users)
    .where("role", "==", "super_admin")
    .where("accountStatus", "==", "active")
    .get();
  return snap.size;
}

export async function createPublicUserProfile(params: {
  uid: string;
  fullName: string;
  email: string;
  phone?: string | null;
  role: PublicRegistrationRole;
  preferredLanguage: "es" | "en";
  emailVerified: boolean;
}): Promise<UserDocument> {
  const db = getAdminDb();
  const auth = getAdminAuth();
  const now = nowTimestamp();

  const docData = {
    uid: params.uid,
    fullName: params.fullName,
    email: params.email.toLowerCase(),
    phone: params.phone ?? null,
    photoURL: null,
    role: params.role,
    accountStatus: "active" as AccountStatus,
    preferredLanguage: params.preferredLanguage,
    emailVerified: params.emailVerified,
    createdAt: now,
    updatedAt: now,
    lastLoginAt: now,
  };

  await db.collection(COLLECTIONS.users).doc(params.uid).set(docData, {
    merge: false,
  });

  await auth.setCustomUserClaims(params.uid, {
    role: params.role,
    accountStatus: "active",
  });

  await writeAuditLog({
    action: "user.created",
    actorUid: params.uid,
    actorRole: params.role,
    targetCollection: COLLECTIONS.users,
    targetId: params.uid,
    summary: `Public registration created ${params.role} account`,
    metadata: { email: params.email.toLowerCase(), role: params.role },
  });

  return mapUserDoc(params.uid, docData);
}

export async function syncUserLoginMetadata(params: {
  uid: string;
  emailVerified: boolean;
}): Promise<void> {
  const db = getAdminDb();
  await db.collection(COLLECTIONS.users).doc(params.uid).set(
    {
      emailVerified: params.emailVerified,
      lastLoginAt: nowTimestamp(),
      updatedAt: nowTimestamp(),
    },
    { merge: true }
  );
}

/**
 * Trusted server-side role change that prevents demoting the last active super_admin
 * and synchronizes both Firestore and Firebase custom claims.
 */
export async function updateUserRoleAuthorized(params: {
  actorUid: string;
  actorRole: UserRole;
  targetUid: string;
  newRole: UserRole;
}): Promise<UserDocument> {
  const db = getAdminDb();
  const auth = getAdminAuth();
  const existing = await getUserByUid(params.targetUid);
  if (!existing) {
    throw new DomainError("USER_NOT_FOUND", "Target user profile not found", 404);
  }

  if (
    existing.role === "super_admin" &&
    params.newRole !== "super_admin" &&
    existing.accountStatus === "active"
  ) {
    const activeSuperAdmins = await countActiveSuperAdmins();
    if (activeSuperAdmins <= 1) {
      throw new DomainError(
        "LAST_SUPER_ADMIN",
        "Cannot demote the last active super_admin account.",
        409
      );
    }
  }

  const now = nowTimestamp();
  await db.collection(COLLECTIONS.users).doc(params.targetUid).update({
    role: params.newRole,
    updatedAt: now,
  });

  await auth.setCustomUserClaims(params.targetUid, {
    role: params.newRole,
    accountStatus: existing.accountStatus,
  });

  await writeAuditLog({
    action: "user.role_changed",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.users,
    targetId: params.targetUid,
    summary: `Role changed from ${existing.role} to ${params.newRole}`,
    metadata: { previousRole: existing.role, newRole: params.newRole },
  });

  return {
    ...existing,
    role: params.newRole,
    updatedAt: now.toDate().toISOString(),
  };
}

export async function updateUserStatusAuthorized(params: {
  actorUid: string;
  actorRole: UserRole;
  targetUid: string;
  newStatus: AccountStatus;
}): Promise<UserDocument> {
  const db = getAdminDb();
  const auth = getAdminAuth();
  const existing = await getUserByUid(params.targetUid);
  if (!existing) {
    throw new DomainError("USER_NOT_FOUND", "Target user profile not found", 404);
  }

  if (
    existing.role === "super_admin" &&
    existing.accountStatus === "active" &&
    params.newStatus !== "active"
  ) {
    const activeSuperAdmins = await countActiveSuperAdmins();
    if (activeSuperAdmins <= 1) {
      throw new DomainError(
        "LAST_SUPER_ADMIN",
        "Cannot suspend or disable the last active super_admin account.",
        409
      );
    }
  }

  const now = nowTimestamp();
  await db.collection(COLLECTIONS.users).doc(params.targetUid).update({
    accountStatus: params.newStatus,
    updatedAt: now,
  });

  await auth.setCustomUserClaims(params.targetUid, {
    role: existing.role,
    accountStatus: params.newStatus,
  });

  if (params.newStatus === "suspended" || params.newStatus === "disabled") {
    await auth.revokeRefreshTokens(params.targetUid);
  }

  await writeAuditLog({
    action: "user.status_changed",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.users,
    targetId: params.targetUid,
    summary: `Account status changed from ${existing.accountStatus} to ${params.newStatus}`,
    metadata: { previousStatus: existing.accountStatus, newStatus: params.newStatus },
  });

  return {
    ...existing,
    accountStatus: params.newStatus,
    updatedAt: now.toDate().toISOString(),
  };
}

export interface ListUsersQuery extends PaginationOptions {
  search?: string;
  role?: UserRole;
  status?: AccountStatus;
}

export async function listUsers(
  options: ListUsersQuery = {}
): Promise<{ items: UserDocument[]; nextCursor: string | null }> {
  const db = getAdminDb();
  const pageLimit = Math.min(Math.max(options.limit ?? 20, 1), 50);

  let query: FirebaseFirestore.Query = db.collection(COLLECTIONS.users);
  if (options.role) {
    query = query.where("role", "==", options.role);
  }
  if (options.status) {
    query = query.where("accountStatus", "==", options.status);
  }

  query = query.orderBy("createdAt", "desc").limit(pageLimit + 1);

  if (options.startAfterId) {
    const cursor = await db
      .collection(COLLECTIONS.users)
      .doc(options.startAfterId)
      .get();
    if (cursor.exists) {
      query = query.startAfter(cursor);
    }
  }

  const snap = await query.get();
  const hasMore = snap.docs.length > pageLimit;
  const docs = hasMore ? snap.docs.slice(0, pageLimit) : snap.docs;
  let items = docs.map((doc) => mapUserDoc(doc.id, doc.data()));

  if (options.search?.trim()) {
    const q = options.search.trim().toLowerCase();
    items = items.filter(
      (u) =>
        u.fullName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q)
    );
  }

  return {
    items,
    nextCursor: hasMore ? docs[docs.length - 1]?.id ?? null : null,
  };
}
