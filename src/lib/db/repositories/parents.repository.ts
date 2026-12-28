import { getAdminDb } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { nowTimestamp, toIsoString } from "@/lib/firebase/timestamps";
import type { ParentDocument } from "@/lib/db/models";

function mapParentDoc(
  id: string,
  d: Record<string, unknown>
): ParentDocument {
  return {
    id,
    userId: String(d.userId ?? ""),
    parentCode: String(d.parentCode ?? ""),
    linkedStudentIds: Array.isArray(d.linkedStudentIds)
      ? d.linkedStudentIds.map(String)
      : [],
    relationshipInformation: String(d.relationshipInformation ?? ""),
    createdAt: toIsoString(d.createdAt) ?? new Date().toISOString(),
    updatedAt: toIsoString(d.updatedAt) ?? new Date().toISOString(),
  };
}

export async function getParentByUserId(
  userId: string
): Promise<ParentDocument | null> {
  const db = getAdminDb();
  const snap = await db
    .collection(COLLECTIONS.parents)
    .where("userId", "==", userId)
    .limit(1)
    .get();
  if (snap.empty) return null;
  const doc = snap.docs[0];
  return mapParentDoc(doc.id, doc.data());
}

export async function createInitialParentProfile(
  userId: string
): Promise<ParentDocument> {
  const db = getAdminDb();
  const existing = await getParentByUserId(userId);
  if (existing) return existing;

  const now = nowTimestamp();
  const codeSuffix = userId.slice(0, 6).toUpperCase();
  const data = {
    userId,
    parentCode: `RMA-PAR-${codeSuffix}`,
    linkedStudentIds: [],
    relationshipInformation: "",
    createdAt: now,
    updatedAt: now,
  };

  await db.collection(COLLECTIONS.parents).doc(userId).set(data);
  return mapParentDoc(userId, data);
}
