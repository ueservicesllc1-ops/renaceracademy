import { getAdminDb } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { nowTimestamp, toIsoString } from "@/lib/firebase/timestamps";
import type { UserRole } from "@/lib/auth/roles";
import type { AcademicLevelId } from "@/lib/db/models";
import type {
  CurriculumDocument,
  CurriculumStatus,
  CurriculumVersionDocument,
} from "@/lib/db/academic-models";
import { DomainError } from "@/lib/db/errors";
import { writeAuditLog } from "./audit-logs.repository";

function mapCurriculum(
  id: string,
  d: Record<string, unknown>
): CurriculumDocument {
  return {
    id,
    code: String(d.code ?? id),
    title: String(d.title ?? ""),
    programId: String(d.programId ?? ""),
    academicLevelId: (d.academicLevelId as AcademicLevelId) ?? "initiation",
    academicPeriodId:
      typeof d.academicPeriodId === "string" ? d.academicPeriodId : null,
    status: (d.status as CurriculumStatus) ?? "draft",
    currentVersionNumber: Number(d.currentVersionNumber ?? 0),
    publishedVersionId:
      typeof d.publishedVersionId === "string" ? d.publishedVersionId : null,
    subjectIds: Array.isArray(d.subjectIds) ? d.subjectIds.map(String) : [],
    learningObjectives: Array.isArray(d.learningObjectives)
      ? d.learningObjectives.map(String)
      : [],
    competencies: Array.isArray(d.competencies)
      ? d.competencies.map(String)
      : [],
    requiredMaterials: Array.isArray(d.requiredMaterials)
      ? d.requiredMaterials.map(String)
      : [],
    evaluationCriteria: String(d.evaluationCriteria ?? ""),
    createdAt: toIsoString(d.createdAt) ?? new Date().toISOString(),
    updatedAt: toIsoString(d.updatedAt) ?? new Date().toISOString(),
  };
}

export async function listCurricula(filters?: {
  programId?: string;
  academicLevelId?: AcademicLevelId;
  status?: CurriculumStatus;
  search?: string;
}): Promise<CurriculumDocument[]> {
  const db = getAdminDb();
  let query: FirebaseFirestore.Query = db.collection(COLLECTIONS.curriculum);

  if (filters?.programId) {
    query = query.where("programId", "==", filters.programId);
  }
  if (filters?.academicLevelId) {
    query = query.where("academicLevelId", "==", filters.academicLevelId);
  }
  if (filters?.status) {
    query = query.where("status", "==", filters.status);
  }

  const snap = await query.orderBy("updatedAt", "desc").get();
  let items = snap.docs.map((doc) => mapCurriculum(doc.id, doc.data()));

  if (filters?.search?.trim()) {
    const q = filters.search.trim().toLowerCase();
    items = items.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        c.programId.toLowerCase().includes(q)
    );
  }

  return items;
}

export async function getCurriculumById(
  id: string
): Promise<CurriculumDocument | null> {
  const db = getAdminDb();
  const snap = await db.collection(COLLECTIONS.curriculum).doc(id).get();
  if (!snap.exists) return null;
  return mapCurriculum(snap.id, snap.data() ?? {});
}

export async function listCurriculumVersions(
  curriculumId: string
): Promise<CurriculumVersionDocument[]> {
  const db = getAdminDb();
  const snap = await db
    .collection(COLLECTIONS.curriculumVersions)
    .where("curriculumId", "==", curriculumId)
    .orderBy("versionNumber", "desc")
    .get();

  return snap.docs.map((doc) => {
    const d = doc.data();
    return {
      id: doc.id,
      curriculumId: String(d.curriculumId ?? curriculumId),
      versionNumber: Number(d.versionNumber ?? 1),
      publishedByUid: String(d.publishedByUid ?? ""),
      publishedAt: toIsoString(d.publishedAt) ?? new Date().toISOString(),
      changeSummary: String(d.changeSummary ?? ""),
      snapshot: d.snapshot,
    };
  });
}

export async function createCurriculumAuthorized(params: {
  actorUid: string;
  actorRole: UserRole;
  code: string;
  title: string;
  programId: string;
  academicLevelId: AcademicLevelId;
  academicPeriodId?: string | null;
  subjectIds: string[];
  learningObjectives: string[];
  competencies: string[];
  requiredMaterials: string[];
  evaluationCriteria: string;
}): Promise<CurriculumDocument> {
  const db = getAdminDb();
  const normalizedCode = params.code.trim().toUpperCase();

  if (
    params.programId === "music-theory" ||
    params.programId === "music_theory" ||
    params.programId === "music-direction" ||
    params.programId === "worship-leadership"
  ) {
    throw new DomainError(
      "INVALID_PROGRAM_SCOPE",
      "Music Theory is transversal and cannot be a standalone curriculum program.",
      400
    );
  }

  // Enforce active program/level rule if documents exist in catalog
  const [programSnap, levelSnap, dupCode] = await Promise.all([
    db.collection(COLLECTIONS.programs).doc(params.programId).get(),
    db.collection(COLLECTIONS.academicLevels).doc(params.academicLevelId).get(),
    db
      .collection(COLLECTIONS.curriculum)
      .where("code", "==", normalizedCode)
      .limit(1)
      .get(),
  ]);

  if (programSnap.exists && programSnap.data()?.status === "inactive") {
    throw new DomainError(
      "INACTIVE_PROGRAM",
      "Cannot create a new curriculum for an inactive academic program.",
      409
    );
  }
  if (levelSnap.exists && levelSnap.data()?.status === "inactive") {
    throw new DomainError(
      "INACTIVE_LEVEL",
      "Cannot create a new curriculum for an inactive academic level.",
      409
    );
  }
  if (!dupCode.empty) {
    throw new DomainError(
      "DUPLICATE_CURRICULUM_CODE",
      `Curriculum code ${normalizedCode} already exists.`,
      409
    );
  }

  const ref = db.collection(COLLECTIONS.curriculum).doc();
  const now = nowTimestamp();
  const data = {
    code: normalizedCode,
    title: params.title.trim(),
    programId: params.programId,
    academicLevelId: params.academicLevelId,
    academicPeriodId: params.academicPeriodId ?? null,
    status: "draft" as CurriculumStatus,
    currentVersionNumber: 0,
    publishedVersionId: null,
    subjectIds: params.subjectIds,
    learningObjectives: params.learningObjectives,
    competencies: params.competencies,
    requiredMaterials: params.requiredMaterials,
    evaluationCriteria: params.evaluationCriteria,
    createdAt: now,
    updatedAt: now,
  };

  await ref.set(data);

  await writeAuditLog({
    action: "curriculum.created",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.curriculum,
    targetId: ref.id,
    summary: `Created draft curriculum ${params.title} (${normalizedCode})`,
    metadata: {
      programId: params.programId,
      academicLevelId: params.academicLevelId,
    },
  });

  return mapCurriculum(ref.id, data);
}

export async function updateCurriculumAuthorized(params: {
  actorUid: string;
  actorRole: UserRole;
  curriculumId: string;
  updates: Partial<{
    title: string;
    academicPeriodId: string | null;
    subjectIds: string[];
    learningObjectives: string[];
    competencies: string[];
    requiredMaterials: string[];
    evaluationCriteria: string;
  }>;
}): Promise<CurriculumDocument> {
  const db = getAdminDb();
  const existing = await getCurriculumById(params.curriculumId);
  if (!existing) {
    throw new DomainError("CURRICULUM_NOT_FOUND", "Curriculum not found", 404);
  }
  if (existing.status === "archived") {
    throw new DomainError(
      "CURRICULUM_ARCHIVED",
      "Archived curricula are read-only to preserve historical academic records.",
      409
    );
  }

  await db
    .collection(COLLECTIONS.curriculum)
    .doc(params.curriculumId)
    .update({ ...params.updates, updatedAt: nowTimestamp() });

  await writeAuditLog({
    action: "curriculum.updated",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.curriculum,
    targetId: params.curriculumId,
    summary: `Updated curriculum working draft ${existing.code}`,
    metadata: { changedFields: Object.keys(params.updates) },
  });

  const refreshed = await getCurriculumById(params.curriculumId);
  return refreshed ?? existing;
}

/**
 * Publishes an immutable version snapshot in `curriculumVersions` or archives the curriculum.
 * Never overwrites previously published versions.
 */
export async function publishOrArchiveCurriculumAuthorized(params: {
  actorUid: string;
  actorRole: UserRole;
  curriculumId: string;
  action: "publish" | "archive";
  changeSummary: string;
}): Promise<{
  curriculum: CurriculumDocument;
  version: CurriculumVersionDocument | null;
}> {
  const db = getAdminDb();
  const existing = await getCurriculumById(params.curriculumId);
  if (!existing) {
    throw new DomainError("CURRICULUM_NOT_FOUND", "Curriculum not found", 404);
  }

  const now = nowTimestamp();

  if (params.action === "archive") {
    await db.collection(COLLECTIONS.curriculum).doc(params.curriculumId).update({
      status: "archived",
      updatedAt: now,
    });
    await writeAuditLog({
      action: "curriculum.archived",
      actorUid: params.actorUid,
      actorRole: params.actorRole,
      targetCollection: COLLECTIONS.curriculum,
      targetId: params.curriculumId,
      summary: `Archived curriculum ${existing.code}`,
      metadata: { currentVersionNumber: existing.currentVersionNumber },
    });
    const refreshed = await getCurriculumById(params.curriculumId);
    return { curriculum: refreshed ?? existing, version: null };
  }

  const nextVersionNumber = existing.currentVersionNumber + 1;
  const versionId = `${params.curriculumId}_v${nextVersionNumber}`;

  const versionData = {
    curriculumId: params.curriculumId,
    versionNumber: nextVersionNumber,
    publishedByUid: params.actorUid,
    publishedAt: now,
    changeSummary: params.changeSummary,
    snapshot: {
      code: existing.code,
      title: existing.title,
      programId: existing.programId,
      academicLevelId: existing.academicLevelId,
      subjectIds: existing.subjectIds,
      learningObjectives: existing.learningObjectives,
      competencies: existing.competencies,
      requiredMaterials: existing.requiredMaterials,
      evaluationCriteria: existing.evaluationCriteria,
    },
  };

  const batch = db.batch();
  batch.set(
    db.collection(COLLECTIONS.curriculumVersions).doc(versionId),
    versionData,
    { merge: false }
  );
  batch.update(db.collection(COLLECTIONS.curriculum).doc(params.curriculumId), {
    status: "published",
    currentVersionNumber: nextVersionNumber,
    publishedVersionId: versionId,
    updatedAt: now,
  });
  await batch.commit();

  await writeAuditLog({
    action: "curriculum.published",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.curriculumVersions,
    targetId: versionId,
    summary: `Published immutable curriculum ${existing.code} v${nextVersionNumber}`,
    metadata: {
      curriculumId: params.curriculumId,
      versionNumber: nextVersionNumber,
      changeSummary: params.changeSummary,
    },
  });

  const refreshed = await getCurriculumById(params.curriculumId);
  return {
    curriculum: refreshed ?? existing,
    version: {
      id: versionId,
      ...versionData,
      publishedAt: now.toDate().toISOString(),
    },
  };
}
