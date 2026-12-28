import { getAdminDb } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { nowTimestamp, toIsoString } from "@/lib/firebase/timestamps";
import type { UserRole } from "@/lib/auth/roles";
import type {
  AuditAction,
  AuditLogDocument,
  PaginationOptions,
} from "@/lib/db/models";

export interface CreateAuditLogInput {
  action: AuditAction;
  actorUid: string;
  actorRole: UserRole | "system";
  targetCollection: string;
  targetId: string;
  summary: string;
  metadata?: Record<string, unknown>;
}

/**
 * Trusted server-only audit log writer.
 * Clients cannot create, update, or delete auditLogs per firestore.rules.
 */
export async function writeAuditLog(
  input: CreateAuditLogInput
): Promise<string> {
  const db = getAdminDb();
  const ref = db.collection(COLLECTIONS.auditLogs).doc();
  await ref.set({
    action: input.action,
    actorUid: input.actorUid,
    actorRole: input.actorRole,
    targetCollection: input.targetCollection,
    targetId: input.targetId,
    summary: input.summary,
    metadata: input.metadata ?? {},
    createdAt: nowTimestamp(),
  });
  return ref.id;
}

export async function listAuditLogs(
  options: PaginationOptions = {}
): Promise<AuditLogDocument[]> {
  const db = getAdminDb();
  const pageLimit = Math.min(Math.max(options.limit ?? 25, 1), 100);
  let query = db
    .collection(COLLECTIONS.auditLogs)
    .orderBy("createdAt", "desc")
    .limit(pageLimit);

  if (options.startAfterId) {
    const cursor = await db
      .collection(COLLECTIONS.auditLogs)
      .doc(options.startAfterId)
      .get();
    if (cursor.exists) {
      query = query.startAfter(cursor);
    }
  }

  const snap = await query.get();
  return snap.docs.map((doc) => {
    const d = doc.data();
    return {
      id: doc.id,
      action: d.action,
      actorUid: d.actorUid,
      actorRole: d.actorRole,
      targetCollection: d.targetCollection,
      targetId: d.targetId,
      summary: d.summary,
      metadata: d.metadata ?? {},
      createdAt: toIsoString(d.createdAt) ?? new Date().toISOString(),
    };
  });
}
