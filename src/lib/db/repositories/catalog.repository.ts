import { getAdminDb } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { nowTimestamp, toIsoString } from "@/lib/firebase/timestamps";
import type { UserRole } from "@/lib/auth/roles";
import type {
  AcademicLevelDocument,
  AcademicLevelId,
  DepartmentDocument,
  DepartmentId,
  Modality,
  ProgramDocument,
  ProgramStatus,
} from "@/lib/db/models";
import { OFFICIAL_ACADEMIC_LEVEL_IDS } from "@/lib/db/models";
import { DomainError } from "@/lib/db/errors";
import { writeAuditLog } from "./audit-logs.repository";

function mapProgramDoc(
  id: string,
  d: Record<string, unknown>
): ProgramDocument {
  return {
    id,
    code: String(d.code ?? `RMA-${id.toUpperCase()}`),
    name: (d.name as { es: string; en: string }) ?? { es: id, en: id },
    slug: String(d.slug ?? id),
    departmentId: (d.departmentId as DepartmentId) ?? "piano",
    description: (d.description as { es: string; en: string }) ?? {
      es: "",
      en: "",
    },
    administrativeDescription: String(d.administrativeDescription ?? ""),
    imageUrl: typeof d.imageUrl === "string" ? d.imageUrl : null,
    modalityOptions: Array.isArray(d.modalityOptions)
      ? (d.modalityOptions as Modality[])
      : ["in_person", "online"],
    ageGroups: Array.isArray(d.ageGroups)
      ? (d.ageGroups as ProgramDocument["ageGroups"])
      : ["children", "teenagers", "adults"],
    academicLevelIds: Array.isArray(d.academicLevelIds)
      ? (d.academicLevelIds as AcademicLevelId[])
      : [...OFFICIAL_ACADEMIC_LEVEL_IDS],
    curriculumId: typeof d.curriculumId === "string" ? d.curriculumId : null,
    status: (d.status as ProgramStatus) ?? "active",
    createdAt: toIsoString(d.createdAt) ?? new Date().toISOString(),
    updatedAt: toIsoString(d.updatedAt) ?? new Date().toISOString(),
  };
}

export async function listDepartments(): Promise<DepartmentDocument[]> {
  const db = getAdminDb();
  const snap = await db.collection(COLLECTIONS.departments).get();
  return snap.docs.map((doc) => {
    const d = doc.data();
    return {
      id: doc.id as DepartmentId,
      name: d.name,
      slug: d.slug,
      description: d.description,
      status: d.status ?? "active",
      createdAt: toIsoString(d.createdAt) ?? new Date().toISOString(),
      updatedAt: toIsoString(d.updatedAt) ?? new Date().toISOString(),
    };
  });
}

export async function listAcademicLevels(): Promise<
  Array<AcademicLevelDocument & { studentCount: number }>
> {
  const db = getAdminDb();
  const [levelsSnap, studentsSnap] = await Promise.all([
    db.collection(COLLECTIONS.academicLevels).orderBy("order", "asc").get(),
    db.collection(COLLECTIONS.students).select("currentAcademicLevel").get(),
  ]);

  const counts = new Map<string, number>();
  for (const doc of studentsSnap.docs) {
    const lvl = String(doc.data().currentAcademicLevel ?? "");
    counts.set(lvl, (counts.get(lvl) ?? 0) + 1);
  }

  return levelsSnap.docs.map((doc) => {
    const d = doc.data();
    return {
      id: doc.id as AcademicLevelId,
      order: Number(d.order ?? 0),
      name: d.name ?? { es: doc.id, en: doc.id },
      description: d.description ?? { es: "", en: "" },
      status: d.status === "inactive" ? "inactive" : "active",
      studentCount: counts.get(doc.id) ?? 0,
      createdAt: toIsoString(d.createdAt) ?? new Date().toISOString(),
      updatedAt: toIsoString(d.updatedAt) ?? new Date().toISOString(),
    };
  });
}

export async function updateAcademicLevelAuthorized(params: {
  actorUid: string;
  actorRole: UserRole;
  levelId: AcademicLevelId;
  updates: Partial<{
    order: number;
    nameEs: string;
    nameEn: string;
    descriptionEs: string;
    descriptionEn: string;
    status: "active" | "inactive";
  }>;
}): Promise<AcademicLevelDocument> {
  const db = getAdminDb();
  const ref = db.collection(COLLECTIONS.academicLevels).doc(params.levelId);
  const snap = await ref.get();
  if (!snap.exists) {
    throw new DomainError("LEVEL_NOT_FOUND", "Academic level not found", 404);
  }

  const existing = snap.data() ?? {};
  const now = nowTimestamp();

  const patch: Record<string, unknown> = { updatedAt: now };
  if (params.updates.order !== undefined) patch.order = params.updates.order;
  if (params.updates.status !== undefined) patch.status = params.updates.status;
  if (params.updates.nameEs || params.updates.nameEn) {
    patch.name = {
      es: params.updates.nameEs ?? existing.name?.es ?? params.levelId,
      en: params.updates.nameEn ?? existing.name?.en ?? params.levelId,
    };
  }
  if (params.updates.descriptionEs || params.updates.descriptionEn) {
    patch.description = {
      es: params.updates.descriptionEs ?? existing.description?.es ?? "",
      en: params.updates.descriptionEn ?? existing.description?.en ?? "",
    };
  }

  await ref.update(patch);

  await writeAuditLog({
    action: "academic_level.updated",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.academicLevels,
    targetId: params.levelId,
    summary: `Updated academic level ${params.levelId}`,
    metadata: { changedFields: Object.keys(params.updates) },
  });

  const updated = (await ref.get()).data() ?? {};
  return {
    id: params.levelId,
    order: Number(updated.order ?? 0),
    name: updated.name,
    description: updated.description,
    status: updated.status === "inactive" ? "inactive" : "active",
    createdAt: toIsoString(updated.createdAt) ?? new Date().toISOString(),
    updatedAt: toIsoString(updated.updatedAt) ?? new Date().toISOString(),
  };
}

export async function listPrograms(filters?: {
  search?: string;
  status?: ProgramStatus;
  departmentId?: DepartmentId;
}): Promise<ProgramDocument[]> {
  const db = getAdminDb();
  let query: FirebaseFirestore.Query = db.collection(COLLECTIONS.programs);

  if (filters?.status) {
    query = query.where("status", "==", filters.status);
  }
  if (filters?.departmentId) {
    query = query.where("departmentId", "==", filters.departmentId);
  }

  const snap = await query.get();
  let items = snap.docs.map((doc) => mapProgramDoc(doc.id, doc.data()));

  if (filters?.search?.trim()) {
    const q = filters.search.trim().toLowerCase();
    items = items.filter(
      (p) =>
        p.name.en.toLowerCase().includes(q) ||
        p.name.es.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q) ||
        p.slug.toLowerCase().includes(q)
    );
  }

  return items;
}

export async function getProgramById(
  programId: string
): Promise<ProgramDocument | null> {
  const db = getAdminDb();
  const snap = await db.collection(COLLECTIONS.programs).doc(programId).get();
  if (!snap.exists) return null;
  return mapProgramDoc(snap.id, snap.data() ?? {});
}

export async function createProgramAuthorized(params: {
  actorUid: string;
  actorRole: UserRole;
  code: string;
  slug: string;
  departmentId: DepartmentId;
  nameEs: string;
  nameEn: string;
  descriptionEs: string;
  descriptionEn: string;
  administrativeDescription: string;
  imageUrl?: string | null;
  modalityOptions: Modality[];
  ageGroups: Array<"children" | "teenagers" | "adults">;
  status: ProgramStatus;
}): Promise<ProgramDocument> {
  const db = getAdminDb();
  const normalizedCode = params.code.trim().toUpperCase();
  const normalizedSlug = params.slug.trim().toLowerCase();

  const [dupCode, dupSlug] = await Promise.all([
    db
      .collection(COLLECTIONS.programs)
      .where("code", "==", normalizedCode)
      .limit(1)
      .get(),
    db.collection(COLLECTIONS.programs).doc(normalizedSlug).get(),
  ]);

  if (!dupCode.empty) {
    throw new DomainError(
      "DUPLICATE_PROGRAM_CODE",
      `Program code ${normalizedCode} is already in use.`,
      409
    );
  }
  if (dupSlug.exists) {
    throw new DomainError(
      "DUPLICATE_PROGRAM_SLUG",
      `Program slug "${normalizedSlug}" already exists.`,
      409
    );
  }

  const now = nowTimestamp();
  const data = {
    code: normalizedCode,
    slug: normalizedSlug,
    departmentId: params.departmentId,
    name: { es: params.nameEs, en: params.nameEn },
    description: { es: params.descriptionEs, en: params.descriptionEn },
    administrativeDescription: params.administrativeDescription,
    imageUrl: params.imageUrl ?? null,
    modalityOptions: params.modalityOptions,
    ageGroups: params.ageGroups,
    academicLevelIds: [...OFFICIAL_ACADEMIC_LEVEL_IDS],
    curriculumId: null,
    status: params.status,
    createdAt: now,
    updatedAt: now,
  };

  await db.collection(COLLECTIONS.programs).doc(normalizedSlug).set(data);

  await writeAuditLog({
    action: "program.created",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.programs,
    targetId: normalizedSlug,
    summary: `Created academic program ${params.nameEn} (${normalizedCode})`,
    metadata: { code: normalizedCode, departmentId: params.departmentId, status: params.status },
  });

  return mapProgramDoc(normalizedSlug, data);
}

export async function updateProgramAuthorized(params: {
  actorUid: string;
  actorRole: UserRole;
  programId: string;
  updates: Partial<{
    code: string;
    departmentId: DepartmentId;
    nameEs: string;
    nameEn: string;
    descriptionEs: string;
    descriptionEn: string;
    administrativeDescription: string;
    imageUrl: string | null;
    modalityOptions: Modality[];
    ageGroups: Array<"children" | "teenagers" | "adults">;
    status: ProgramStatus;
  }>;
}): Promise<ProgramDocument> {
  const db = getAdminDb();
  const existing = await getProgramById(params.programId);
  if (!existing) {
    throw new DomainError("PROGRAM_NOT_FOUND", "Academic program not found", 404);
  }

  if (params.updates.code && params.updates.code !== existing.code) {
    const dupCode = await db
      .collection(COLLECTIONS.programs)
      .where("code", "==", params.updates.code.toUpperCase())
      .limit(1)
      .get();
    if (!dupCode.empty) {
      throw new DomainError(
        "DUPLICATE_PROGRAM_CODE",
        `Program code ${params.updates.code.toUpperCase()} is already in use.`,
        409
      );
    }
  }

  const now = nowTimestamp();
  const patch: Record<string, unknown> = { updatedAt: now };

  if (params.updates.code) patch.code = params.updates.code.toUpperCase();
  if (params.updates.departmentId) patch.departmentId = params.updates.departmentId;
  if (params.updates.nameEs || params.updates.nameEn) {
    patch.name = {
      es: params.updates.nameEs ?? existing.name.es,
      en: params.updates.nameEn ?? existing.name.en,
    };
  }
  if (params.updates.descriptionEs || params.updates.descriptionEn) {
    patch.description = {
      es: params.updates.descriptionEs ?? existing.description.es,
      en: params.updates.descriptionEn ?? existing.description.en,
    };
  }
  if (params.updates.administrativeDescription !== undefined) {
    patch.administrativeDescription = params.updates.administrativeDescription;
  }
  if (params.updates.imageUrl !== undefined) patch.imageUrl = params.updates.imageUrl;
  if (params.updates.modalityOptions) patch.modalityOptions = params.updates.modalityOptions;
  if (params.updates.ageGroups) patch.ageGroups = params.updates.ageGroups;
  if (params.updates.status) patch.status = params.updates.status;

  await db.collection(COLLECTIONS.programs).doc(params.programId).update(patch);

  await writeAuditLog({
    action: "program.updated",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.programs,
    targetId: params.programId,
    summary: `Updated academic program ${existing.name.en}`,
    metadata: {
      changedFields: Object.keys(params.updates),
      previousStatus: existing.status,
      newStatus: params.updates.status ?? existing.status,
    },
  });

  const refreshed = await getProgramById(params.programId);
  return refreshed ?? existing;
}
