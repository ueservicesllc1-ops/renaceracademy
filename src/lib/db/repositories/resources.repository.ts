import { getAdminDb } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { nowTimestamp, toIsoString } from "@/lib/firebase/timestamps";
import type { UserRole } from "@/lib/auth/roles";
import type { AcademicLevelId } from "@/lib/db/models";
import type {
  AcademicResourceDocument,
  CompetencyCategory,
  CompetencyDocument,
  ResourceType,
  ResourceVisibility,
} from "@/lib/db/academic-models";
import { buildAcademicStorageKey } from "@/lib/storage/b2-storage";
import { writeAuditLog } from "./audit-logs.repository";

function mapResource(
  id: string,
  d: Record<string, unknown>
): AcademicResourceDocument {
  return {
    id,
    title: String(d.title ?? ""),
    description: String(d.description ?? ""),
    resourceType: (d.resourceType as ResourceType) ?? "pdf",
    programId: String(d.programId ?? ""),
    academicLevelId: (d.academicLevelId as AcademicLevelId) ?? "initiation",
    subjectId: typeof d.subjectId === "string" ? d.subjectId : null,
    unitId: typeof d.unitId === "string" ? d.unitId : null,
    lessonId: typeof d.lessonId === "string" ? d.lessonId : null,
    language:
      d.language === "en" || d.language === "bilingual" ? d.language : "es",
    visibility: (d.visibility as ResourceVisibility) ?? "enrolled_students",
    storageProvider:
      d.storageProvider === "external_link" ? "external_link" : "backblaze_b2",
    storageKey: typeof d.storageKey === "string" ? d.storageKey : null,
    externalUrl: typeof d.externalUrl === "string" ? d.externalUrl : null,
    authorUid: String(d.authorUid ?? ""),
    createdAt: toIsoString(d.createdAt) ?? new Date().toISOString(),
    updatedAt: toIsoString(d.updatedAt) ?? new Date().toISOString(),
  };
}

export async function listAcademicResources(filters?: {
  programId?: string;
  academicLevelId?: AcademicLevelId;
  resourceType?: ResourceType;
  visibility?: ResourceVisibility;
  search?: string;
}): Promise<AcademicResourceDocument[]> {
  const db = getAdminDb();
  let query: FirebaseFirestore.Query = db.collection(
    COLLECTIONS.academicResources
  );
  if (filters?.programId) query = query.where("programId", "==", filters.programId);
  if (filters?.academicLevelId) {
    query = query.where("academicLevelId", "==", filters.academicLevelId);
  }
  if (filters?.resourceType) {
    query = query.where("resourceType", "==", filters.resourceType);
  }
  if (filters?.visibility) {
    query = query.where("visibility", "==", filters.visibility);
  }

  const snap = await query.orderBy("createdAt", "desc").get();
  let items = snap.docs.map((doc) => mapResource(doc.id, doc.data()));
  if (filters?.search?.trim()) {
    const q = filters.search.trim().toLowerCase();
    items = items.filter((r) => r.title.toLowerCase().includes(q));
  }
  return items;
}

export async function getAcademicResourceById(
  id: string
): Promise<AcademicResourceDocument | null> {
  const db = getAdminDb();
  const snap = await db.collection(COLLECTIONS.academicResources).doc(id).get();
  if (!snap.exists) return null;
  return mapResource(snap.id, snap.data() ?? {});
}

export async function createAcademicResourceAuthorized(params: {
  actorUid: string;
  actorRole: UserRole;
  title: string;
  description: string;
  resourceType: ResourceType;
  programId: string;
  academicLevelId: AcademicLevelId;
  subjectId?: string | null;
  unitId?: string | null;
  lessonId?: string | null;
  language: "es" | "en" | "bilingual";
  visibility: ResourceVisibility;
  storageProvider: "backblaze_b2" | "external_link";
  storageKey?: string | null;
  externalUrl?: string | null;
}): Promise<AcademicResourceDocument> {
  const db = getAdminDb();
  const ref = db.collection(COLLECTIONS.academicResources).doc();
  const now = nowTimestamp();

  const resolvedStorageKey =
    params.storageProvider === "backblaze_b2"
      ? params.storageKey ||
        buildAcademicStorageKey({
          programId: params.programId,
          academicLevelId: params.academicLevelId,
          resourceId: ref.id,
          fileName: params.title,
        })
      : null;

  const data = {
    title: params.title,
    description: params.description,
    resourceType: params.resourceType,
    programId: params.programId,
    academicLevelId: params.academicLevelId,
    subjectId: params.subjectId ?? null,
    unitId: params.unitId ?? null,
    lessonId: params.lessonId ?? null,
    language: params.language,
    visibility: params.visibility,
    storageProvider: params.storageProvider,
    storageKey: resolvedStorageKey,
    externalUrl:
      params.storageProvider === "external_link"
        ? params.externalUrl ?? null
        : null,
    authorUid: params.actorUid,
    createdAt: now,
    updatedAt: now,
  };

  await ref.set(data);

  await writeAuditLog({
    action: "resource.created",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.academicResources,
    targetId: ref.id,
    summary: `Cataloged academic resource "${params.title}" (${params.visibility})`,
    metadata: {
      programId: params.programId,
      resourceType: params.resourceType,
      visibility: params.visibility,
      storageProvider: params.storageProvider,
    },
  });

  return mapResource(ref.id, data);
}

export async function listCompetencies(filters?: {
  programId?: string;
  academicLevelId?: AcademicLevelId;
}): Promise<CompetencyDocument[]> {
  const db = getAdminDb();
  let query: FirebaseFirestore.Query = db.collection(COLLECTIONS.competencies);
  if (filters?.programId) query = query.where("programId", "==", filters.programId);
  if (filters?.academicLevelId) {
    query = query.where("academicLevelId", "==", filters.academicLevelId);
  }
  const snap = await query.get();
  return snap.docs.map((doc) => {
    const d = doc.data();
    return {
      id: doc.id,
      programId: String(d.programId ?? ""),
      academicLevelId: (d.academicLevelId as AcademicLevelId) ?? "initiation",
      category: (d.category as CompetencyCategory) ?? "technical",
      title: String(d.title ?? ""),
      description: String(d.description ?? ""),
      measurableCriteria: String(d.measurableCriteria ?? ""),
      status: d.status === "inactive" ? "inactive" : "active",
      createdAt: toIsoString(d.createdAt) ?? new Date().toISOString(),
      updatedAt: toIsoString(d.updatedAt) ?? new Date().toISOString(),
    };
  });
}

export async function createCompetencyAuthorized(params: {
  actorUid: string;
  actorRole: UserRole;
  programId: string;
  academicLevelId: AcademicLevelId;
  category: CompetencyCategory;
  title: string;
  description: string;
  measurableCriteria: string;
}): Promise<CompetencyDocument> {
  const db = getAdminDb();
  const ref = db.collection(COLLECTIONS.competencies).doc();
  const now = nowTimestamp();
  const data = {
    programId: params.programId,
    academicLevelId: params.academicLevelId,
    category: params.category,
    title: params.title,
    description: params.description,
    measurableCriteria: params.measurableCriteria,
    status: "active" as const,
    createdAt: now,
    updatedAt: now,
  };
  await ref.set(data);

  await writeAuditLog({
    action: "competency.created",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.competencies,
    targetId: ref.id,
    summary: `Created ${params.category} competency "${params.title}"`,
    metadata: {
      programId: params.programId,
      academicLevelId: params.academicLevelId,
    },
  });

  return {
    id: ref.id,
    ...data,
    createdAt: now.toDate().toISOString(),
    updatedAt: now.toDate().toISOString(),
  };
}
