import { getAdminDb } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { nowTimestamp, toIsoString } from "@/lib/firebase/timestamps";
import type { UserRole } from "@/lib/auth/roles";
import type { AcademicLevelId, PaginationOptions } from "@/lib/db/models";
import type { LessonDocument } from "@/lib/db/academic-models";
import { DomainError } from "@/lib/db/errors";
import { writeAuditLog } from "./audit-logs.repository";

function mapLesson(id: string, d: Record<string, unknown>): LessonDocument {
  return {
    id,
    title: String(d.title ?? ""),
    programId: String(d.programId ?? ""),
    academicLevelId: (d.academicLevelId as AcademicLevelId) ?? "initiation",
    curriculumId: String(d.curriculumId ?? ""),
    subjectId: String(d.subjectId ?? ""),
    unitId: String(d.unitId ?? ""),
    topicId: String(d.topicId ?? ""),
    learningObjectives: Array.isArray(d.learningObjectives)
      ? d.learningObjectives.map(String)
      : [],
    requiredPreviousKnowledge: String(d.requiredPreviousKnowledge ?? ""),
    theoreticalExplanation: String(d.theoreticalExplanation ?? ""),
    practicalDemonstration: String(d.practicalDemonstration ?? ""),
    exercises: Array.isArray(d.exercises) ? d.exercises.map(String) : [],
    requiredMaterials: Array.isArray(d.requiredMaterials)
      ? d.requiredMaterials.map(String)
      : [],
    suggestedDurationMinutes: Number(d.suggestedDurationMinutes ?? 45),
    evaluationMethod: String(d.evaluationMethod ?? ""),
    homeworkAssignment: String(d.homeworkAssignment ?? ""),
    resourceIds: Array.isArray(d.resourceIds) ? d.resourceIds.map(String) : [],
    status: (d.status as LessonDocument["status"]) ?? "draft",
    createdAt: toIsoString(d.createdAt) ?? new Date().toISOString(),
    updatedAt: toIsoString(d.updatedAt) ?? new Date().toISOString(),
  };
}

export async function listLessons(
  options: PaginationOptions & {
    programId?: string;
    academicLevelId?: AcademicLevelId;
    subjectId?: string;
    status?: "draft" | "published" | "archived";
    search?: string;
  } = {}
): Promise<{ items: LessonDocument[]; nextCursor: string | null }> {
  const db = getAdminDb();
  const pageLimit = Math.min(Math.max(options.limit ?? 20, 1), 50);

  let query: FirebaseFirestore.Query = db.collection(COLLECTIONS.lessons);
  if (options.programId) query = query.where("programId", "==", options.programId);
  if (options.academicLevelId) {
    query = query.where("academicLevelId", "==", options.academicLevelId);
  }
  if (options.subjectId) query = query.where("subjectId", "==", options.subjectId);
  if (options.status) query = query.where("status", "==", options.status);

  query = query.orderBy("updatedAt", "desc").limit(pageLimit + 1);
  if (options.startAfterId) {
    const cursor = await db
      .collection(COLLECTIONS.lessons)
      .doc(options.startAfterId)
      .get();
    if (cursor.exists) query = query.startAfter(cursor);
  }

  const snap = await query.get();
  const hasMore = snap.docs.length > pageLimit;
  const docs = hasMore ? snap.docs.slice(0, pageLimit) : snap.docs;
  let items = docs.map((doc) => mapLesson(doc.id, doc.data()));

  if (options.search?.trim()) {
    const q = options.search.trim().toLowerCase();
    items = items.filter((l) => l.title.toLowerCase().includes(q));
  }

  return {
    items,
    nextCursor: hasMore ? docs[docs.length - 1]?.id ?? null : null,
  };
}

export async function getLessonById(id: string): Promise<LessonDocument | null> {
  const db = getAdminDb();
  const snap = await db.collection(COLLECTIONS.lessons).doc(id).get();
  if (!snap.exists) return null;
  return mapLesson(snap.id, snap.data() ?? {});
}

export async function createLessonAuthorized(params: {
  actorUid: string;
  actorRole: UserRole;
  lesson: Omit<LessonDocument, "id" | "createdAt" | "updatedAt">;
}): Promise<LessonDocument> {
  const db = getAdminDb();
  const ref = db.collection(COLLECTIONS.lessons).doc();
  const now = nowTimestamp();
  const data = { ...params.lesson, createdAt: now, updatedAt: now };
  await ref.set(data);

  await writeAuditLog({
    action: "lesson.created",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.lessons,
    targetId: ref.id,
    summary: `Created lesson "${params.lesson.title}"`,
    metadata: {
      programId: params.lesson.programId,
      subjectId: params.lesson.subjectId,
      status: params.lesson.status,
    },
  });

  return mapLesson(ref.id, data);
}

export async function updateLessonAuthorized(params: {
  actorUid: string;
  actorRole: UserRole;
  lessonId: string;
  updates: Partial<Omit<LessonDocument, "id" | "createdAt" | "updatedAt">>;
}): Promise<LessonDocument> {
  const db = getAdminDb();
  const existing = await getLessonById(params.lessonId);
  if (!existing) {
    throw new DomainError("LESSON_NOT_FOUND", "Lesson not found", 404);
  }

  await db
    .collection(COLLECTIONS.lessons)
    .doc(params.lessonId)
    .update({ ...params.updates, updatedAt: nowTimestamp() });

  await writeAuditLog({
    action: "lesson.updated",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.lessons,
    targetId: params.lessonId,
    summary: `Updated lesson "${existing.title}"`,
    metadata: { changedFields: Object.keys(params.updates) },
  });

  const refreshed = await getLessonById(params.lessonId);
  return refreshed ?? existing;
}
