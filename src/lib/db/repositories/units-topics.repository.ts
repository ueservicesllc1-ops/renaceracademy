import { getAdminDb } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { nowTimestamp, toIsoString } from "@/lib/firebase/timestamps";
import type { UserRole } from "@/lib/auth/roles";
import type { TopicDocument, UnitDocument } from "@/lib/db/academic-models";
import { writeAuditLog } from "./audit-logs.repository";

function mapUnit(id: string, d: Record<string, unknown>): UnitDocument {
  return {
    id,
    curriculumId: String(d.curriculumId ?? ""),
    subjectId: String(d.subjectId ?? ""),
    order: Number(d.order ?? 1),
    title: String(d.title ?? ""),
    description: String(d.description ?? ""),
    learningObjectives: Array.isArray(d.learningObjectives)
      ? d.learningObjectives.map(String)
      : [],
    estimatedDurationHours: Number(d.estimatedDurationHours ?? 4),
    requiredMaterials: Array.isArray(d.requiredMaterials)
      ? d.requiredMaterials.map(String)
      : [],
    practicalActivities: Array.isArray(d.practicalActivities)
      ? d.practicalActivities.map(String)
      : [],
    evaluationCriteria: String(d.evaluationCriteria ?? ""),
    createdAt: toIsoString(d.createdAt) ?? new Date().toISOString(),
    updatedAt: toIsoString(d.updatedAt) ?? new Date().toISOString(),
  };
}

function mapTopic(id: string, d: Record<string, unknown>): TopicDocument {
  return {
    id,
    unitId: String(d.unitId ?? ""),
    subjectId: String(d.subjectId ?? ""),
    order: Number(d.order ?? 1),
    title: String(d.title ?? ""),
    description: String(d.description ?? ""),
    theoreticalContent: String(d.theoreticalContent ?? ""),
    practicalContent: String(d.practicalContent ?? ""),
    requiredSkills: Array.isArray(d.requiredSkills)
      ? d.requiredSkills.map(String)
      : [],
    associatedMediaIds: Array.isArray(d.associatedMediaIds)
      ? d.associatedMediaIds.map(String)
      : [],
    suggestedExercises: Array.isArray(d.suggestedExercises)
      ? d.suggestedExercises.map(String)
      : [],
    createdAt: toIsoString(d.createdAt) ?? new Date().toISOString(),
    updatedAt: toIsoString(d.updatedAt) ?? new Date().toISOString(),
  };
}

export async function listUnits(filters?: {
  curriculumId?: string;
  subjectId?: string;
}): Promise<UnitDocument[]> {
  const db = getAdminDb();
  let query: FirebaseFirestore.Query = db.collection(COLLECTIONS.units);
  if (filters?.curriculumId) {
    query = query.where("curriculumId", "==", filters.curriculumId);
  }
  if (filters?.subjectId) {
    query = query.where("subjectId", "==", filters.subjectId);
  }
  const snap = await query.get();
  return snap.docs
    .map((doc) => mapUnit(doc.id, doc.data()))
    .sort((a, b) => a.order - b.order);
}

export async function createUnitAuthorized(params: {
  actorUid: string;
  actorRole: UserRole;
  curriculumId: string;
  subjectId: string;
  order: number;
  title: string;
  description: string;
  learningObjectives: string[];
  estimatedDurationHours: number;
  requiredMaterials: string[];
  practicalActivities: string[];
  evaluationCriteria: string;
}): Promise<UnitDocument> {
  const db = getAdminDb();
  const ref = db.collection(COLLECTIONS.units).doc();
  const now = nowTimestamp();
  const data = {
    curriculumId: params.curriculumId,
    subjectId: params.subjectId,
    order: params.order,
    title: params.title,
    description: params.description,
    learningObjectives: params.learningObjectives,
    estimatedDurationHours: params.estimatedDurationHours,
    requiredMaterials: params.requiredMaterials,
    practicalActivities: params.practicalActivities,
    evaluationCriteria: params.evaluationCriteria,
    createdAt: now,
    updatedAt: now,
  };
  await ref.set(data);

  await writeAuditLog({
    action: "unit.updated",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.units,
    targetId: ref.id,
    summary: `Created unit "${params.title}" (order ${params.order})`,
    metadata: { curriculumId: params.curriculumId, subjectId: params.subjectId },
  });

  return mapUnit(ref.id, data);
}

export async function listTopics(filters?: {
  unitId?: string;
  subjectId?: string;
}): Promise<TopicDocument[]> {
  const db = getAdminDb();
  let query: FirebaseFirestore.Query = db.collection(COLLECTIONS.topics);
  if (filters?.unitId) {
    query = query.where("unitId", "==", filters.unitId);
  }
  if (filters?.subjectId) {
    query = query.where("subjectId", "==", filters.subjectId);
  }
  const snap = await query.get();
  return snap.docs
    .map((doc) => mapTopic(doc.id, doc.data()))
    .sort((a, b) => a.order - b.order);
}

export async function createTopicAuthorized(params: {
  actorUid: string;
  actorRole: UserRole;
  unitId: string;
  subjectId: string;
  order: number;
  title: string;
  description: string;
  theoreticalContent: string;
  practicalContent: string;
  requiredSkills: string[];
  associatedMediaIds: string[];
  suggestedExercises: string[];
}): Promise<TopicDocument> {
  const db = getAdminDb();
  const ref = db.collection(COLLECTIONS.topics).doc();
  const now = nowTimestamp();
  const data = {
    unitId: params.unitId,
    subjectId: params.subjectId,
    order: params.order,
    title: params.title,
    description: params.description,
    theoreticalContent: params.theoreticalContent,
    practicalContent: params.practicalContent,
    requiredSkills: params.requiredSkills,
    associatedMediaIds: params.associatedMediaIds,
    suggestedExercises: params.suggestedExercises,
    createdAt: now,
    updatedAt: now,
  };
  await ref.set(data);

  await writeAuditLog({
    action: "topic.updated",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.topics,
    targetId: ref.id,
    summary: `Created topic "${params.title}" (order ${params.order})`,
    metadata: { unitId: params.unitId, subjectId: params.subjectId },
  });

  return mapTopic(ref.id, data);
}

export async function reorderAcademicItemsAuthorized(params: {
  actorUid: string;
  actorRole: UserRole;
  entity: "unit" | "topic";
  orderedIds: string[];
}): Promise<void> {
  const db = getAdminDb();
  const collectionName =
    params.entity === "unit" ? COLLECTIONS.units : COLLECTIONS.topics;
  const batch = db.batch();
  const now = nowTimestamp();

  params.orderedIds.forEach((id, index) => {
    batch.update(db.collection(collectionName).doc(id), {
      order: index + 1,
      updatedAt: now,
    });
  });

  await batch.commit();

  await writeAuditLog({
    action: params.entity === "unit" ? "unit.updated" : "topic.updated",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: collectionName,
    targetId: params.orderedIds[0] ?? "batch",
    summary: `Reordered ${params.orderedIds.length} ${params.entity}s`,
    metadata: { orderedIds: params.orderedIds },
  });
}
