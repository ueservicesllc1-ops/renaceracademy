import { getAdminDb } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { nowTimestamp, toIsoString } from "@/lib/firebase/timestamps";
import type { UserRole } from "@/lib/auth/roles";
import type { AcademicLevelId } from "@/lib/db/models";
import type { SubjectDocument } from "@/lib/db/academic-models";
import { DomainError } from "@/lib/db/errors";
import { writeAuditLog } from "./audit-logs.repository";

function mapSubject(id: string, d: Record<string, unknown>): SubjectDocument {
  return {
    id,
    code: String(d.code ?? id),
    name: (d.name as { es: string; en: string }) ?? { es: id, en: id },
    description: String(d.description ?? ""),
    programId: String(d.programId ?? ""),
    academicLevelId: (d.academicLevelId as AcademicLevelId) ?? "initiation",
    isTransversalTheory: Boolean(d.isTransversalTheory),
    required: d.required !== false,
    estimatedDurationHours: Number(d.estimatedDurationHours ?? 12),
    recommendedPrerequisites: Array.isArray(d.recommendedPrerequisites)
      ? d.recommendedPrerequisites.map(String)
      : [],
    learningObjectives: Array.isArray(d.learningObjectives)
      ? d.learningObjectives.map(String)
      : [],
    status: d.status === "inactive" ? "inactive" : "active",
    createdAt: toIsoString(d.createdAt) ?? new Date().toISOString(),
    updatedAt: toIsoString(d.updatedAt) ?? new Date().toISOString(),
  };
}

export async function listSubjects(filters?: {
  programId?: string;
  academicLevelId?: AcademicLevelId;
  status?: "active" | "inactive";
  search?: string;
}): Promise<SubjectDocument[]> {
  const db = getAdminDb();
  let query: FirebaseFirestore.Query = db.collection(COLLECTIONS.subjects);

  if (filters?.programId) {
    query = query.where("programId", "==", filters.programId);
  }
  if (filters?.academicLevelId) {
    query = query.where("academicLevelId", "==", filters.academicLevelId);
  }
  if (filters?.status) {
    query = query.where("status", "==", filters.status);
  }

  const snap = await query.get();
  let items = snap.docs.map((doc) => mapSubject(doc.id, doc.data()));

  if (filters?.search?.trim()) {
    const q = filters.search.trim().toLowerCase();
    items = items.filter(
      (s) =>
        s.name.en.toLowerCase().includes(q) ||
        s.name.es.toLowerCase().includes(q) ||
        s.code.toLowerCase().includes(q)
    );
  }

  return items;
}

export async function getSubjectById(
  id: string
): Promise<SubjectDocument | null> {
  const db = getAdminDb();
  const snap = await db.collection(COLLECTIONS.subjects).doc(id).get();
  if (!snap.exists) return null;
  return mapSubject(snap.id, snap.data() ?? {});
}

export async function createSubjectAuthorized(params: {
  actorUid: string;
  actorRole: UserRole;
  code: string;
  nameEs: string;
  nameEn: string;
  description: string;
  programId: string;
  academicLevelId: AcademicLevelId;
  isTransversalTheory: boolean;
  required: boolean;
  estimatedDurationHours: number;
  recommendedPrerequisites: string[];
  learningObjectives: string[];
  status: "active" | "inactive";
}): Promise<SubjectDocument> {
  const db = getAdminDb();
  const normalizedCode = params.code.trim().toUpperCase();

  if (
    params.programId === "music-theory" ||
    params.programId === "music_theory"
  ) {
    throw new DomainError(
      "INVALID_PROGRAM_SCOPE",
      "Music theory subjects must be associated with one of the six official programs.",
      400
    );
  }

  const dup = await db
    .collection(COLLECTIONS.subjects)
    .where("code", "==", normalizedCode)
    .limit(1)
    .get();
  if (!dup.empty) {
    throw new DomainError(
      "DUPLICATE_SUBJECT_CODE",
      `Subject code ${normalizedCode} already exists.`,
      409
    );
  }

  const ref = db.collection(COLLECTIONS.subjects).doc();
  const now = nowTimestamp();
  const data = {
    code: normalizedCode,
    name: { es: params.nameEs, en: params.nameEn },
    description: params.description,
    programId: params.programId,
    academicLevelId: params.academicLevelId,
    isTransversalTheory: params.isTransversalTheory,
    required: params.required,
    estimatedDurationHours: params.estimatedDurationHours,
    recommendedPrerequisites: params.recommendedPrerequisites,
    learningObjectives: params.learningObjectives,
    status: params.status,
    createdAt: now,
    updatedAt: now,
  };

  await ref.set(data);

  await writeAuditLog({
    action: "subject.created",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.subjects,
    targetId: ref.id,
    summary: `Created subject ${params.nameEn} (${normalizedCode}) for ${params.programId}`,
    metadata: {
      programId: params.programId,
      academicLevelId: params.academicLevelId,
      isTransversalTheory: params.isTransversalTheory,
    },
  });

  return mapSubject(ref.id, data);
}

export async function updateSubjectAuthorized(params: {
  actorUid: string;
  actorRole: UserRole;
  subjectId: string;
  updates: Partial<{
    nameEs: string;
    nameEn: string;
    description: string;
    isTransversalTheory: boolean;
    required: boolean;
    estimatedDurationHours: number;
    recommendedPrerequisites: string[];
    learningObjectives: string[];
    status: "active" | "inactive";
  }>;
}): Promise<SubjectDocument> {
  const db = getAdminDb();
  const existing = await getSubjectById(params.subjectId);
  if (!existing) {
    throw new DomainError("SUBJECT_NOT_FOUND", "Subject not found", 404);
  }

  const patch: Record<string, unknown> = { updatedAt: nowTimestamp() };
  if (params.updates.nameEs || params.updates.nameEn) {
    patch.name = {
      es: params.updates.nameEs ?? existing.name.es,
      en: params.updates.nameEn ?? existing.name.en,
    };
  }
  if (params.updates.description !== undefined) patch.description = params.updates.description;
  if (params.updates.isTransversalTheory !== undefined) {
    patch.isTransversalTheory = params.updates.isTransversalTheory;
  }
  if (params.updates.required !== undefined) patch.required = params.updates.required;
  if (params.updates.estimatedDurationHours !== undefined) {
    patch.estimatedDurationHours = params.updates.estimatedDurationHours;
  }
  if (params.updates.recommendedPrerequisites) {
    patch.recommendedPrerequisites = params.updates.recommendedPrerequisites;
  }
  if (params.updates.learningObjectives) {
    patch.learningObjectives = params.updates.learningObjectives;
  }
  if (params.updates.status) patch.status = params.updates.status;

  await db.collection(COLLECTIONS.subjects).doc(params.subjectId).update(patch);

  await writeAuditLog({
    action: "subject.updated",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.subjects,
    targetId: params.subjectId,
    summary: `Updated subject ${existing.code}`,
    metadata: { changedFields: Object.keys(params.updates) },
  });

  const refreshed = await getSubjectById(params.subjectId);
  return refreshed ?? existing;
}
