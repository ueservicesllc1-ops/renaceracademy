import { getAdminDb } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { nowTimestamp, toIsoString } from "@/lib/firebase/timestamps";
import type { UserRole } from "@/lib/auth/roles";
import type { AcademicLevelId, Modality, UserDocument } from "@/lib/db/models";
import type {
  CourseAccessAssignmentDocument,
  CourseAccessPolicy,
  CourseAccessRequestDocument,
  CourseAccessRequestStatus,
  CourseLessonDocument,
  CourseLessonType,
  CourseModuleDocument,
  CourseStatus,
  DigitalCourseDocument,
} from "@/lib/db/lms-models";
import { writeAuditLog } from "./audit-logs.repository";
import { listEnrollments } from "./enrollments.repository";
import { listClassAssignments } from "./classes.repository";
import { getTeacherByUserId } from "./teachers.repository";

function mapCourse(id: string, d: Record<string, unknown>): DigitalCourseDocument {
  const titleObj = (d.title ?? {}) as Record<string, unknown>;
  const descObj = (d.description ?? {}) as Record<string, unknown>;
  return {
    id,
    code: String(d.code ?? id),
    title: {
      es: String(titleObj.es ?? ""),
      en: String(titleObj.en ?? ""),
    },
    description: {
      es: String(descObj.es ?? ""),
      en: String(descObj.en ?? ""),
    },
    imageUrl: typeof d.imageUrl === "string" ? d.imageUrl : null,
    programId: String(d.programId ?? ""),
    academicLevelId: (d.academicLevelId as AcademicLevelId) ?? "initiation",
    curriculumVersionId:
      typeof d.curriculumVersionId === "string" ? d.curriculumVersionId : null,
    subjectIds: Array.isArray(d.subjectIds) ? d.subjectIds.map(String) : [],
    instructorId: typeof d.instructorId === "string" ? d.instructorId : null,
    language:
      d.language === "en" || d.language === "bilingual" ? d.language : "es",
    modality: (d.modality as Modality) ?? "online",
    estimatedDurationHours: Number(d.estimatedDurationHours ?? 12),
    accessPolicy:
      (d.accessPolicy as CourseAccessPolicy) ?? "program_enrolled",
    allowedClassGroupIds: Array.isArray(d.allowedClassGroupIds)
      ? d.allowedClassGroupIds.map(String)
      : [],
    enrollmentRequirements: String(d.enrollmentRequirements ?? ""),
    status: (d.status as CourseStatus) ?? "draft",
    publishedVersionNumber: Number(d.publishedVersionNumber ?? 0),
    publishedAt: toIsoString(d.publishedAt),
    createdByUid: String(d.createdByUid ?? ""),
    createdAt: toIsoString(d.createdAt) ?? "",
    updatedAt: toIsoString(d.updatedAt) ?? "",
  };
}

function mapModule(id: string, d: Record<string, unknown>): CourseModuleDocument {
  return {
    id,
    courseId: String(d.courseId ?? ""),
    title: String(d.title ?? ""),
    description: String(d.description ?? ""),
    order: Number(d.order ?? 1),
    learningObjectives: Array.isArray(d.learningObjectives)
      ? d.learningObjectives.map(String)
      : [],
    estimatedDurationMinutes: Number(d.estimatedDurationMinutes ?? 60),
    status: (d.status as CourseStatus) ?? "draft",
    createdAt: toIsoString(d.createdAt) ?? "",
    updatedAt: toIsoString(d.updatedAt) ?? "",
  };
}

function mapCourseLesson(
  id: string,
  d: Record<string, unknown>
): CourseLessonDocument {
  return {
    id,
    courseId: String(d.courseId ?? ""),
    moduleId: String(d.moduleId ?? ""),
    academicLessonId:
      typeof d.academicLessonId === "string" ? d.academicLessonId : null,
    title: String(d.title ?? ""),
    description: String(d.description ?? ""),
    lessonType: (d.lessonType as CourseLessonType) ?? "video",
    videoStorageKey:
      typeof d.videoStorageKey === "string" ? d.videoStorageKey : null,
    audioStorageKey:
      typeof d.audioStorageKey === "string" ? d.audioStorageKey : null,
    pdfResourceId:
      typeof d.pdfResourceId === "string" ? d.pdfResourceId : null,
    resourceIds: Array.isArray(d.resourceIds) ? d.resourceIds.map(String) : [],
    linkedAssessmentId:
      typeof d.linkedAssessmentId === "string" ? d.linkedAssessmentId : null,
    textContent: String(d.textContent ?? ""),
    practicalExercises: Array.isArray(d.practicalExercises)
      ? d.practicalExercises.map(String)
      : [],
    learningObjectives: Array.isArray(d.learningObjectives)
      ? d.learningObjectives.map(String)
      : [],
    estimatedDurationMinutes: Number(d.estimatedDurationMinutes ?? 30),
    requiredForCompletion: d.requiredForCompletion !== false,
    order: Number(d.order ?? 1),
    status: (d.status as CourseStatus) ?? "draft",
    createdAt: toIsoString(d.createdAt) ?? "",
    updatedAt: toIsoString(d.updatedAt) ?? "",
  };
}

export async function listCourses(filters?: {
  programId?: string;
  academicLevelId?: string;
  instructorId?: string;
  status?: CourseStatus;
  language?: string;
  limit?: number;
}): Promise<DigitalCourseDocument[]> {
  const db = getAdminDb();
  const snap = await db
    .collection(COLLECTIONS.courses)
    .limit(filters?.limit ?? 150)
    .get();

  let items = snap.docs.map((doc) => mapCourse(doc.id, doc.data()));
  if (filters?.programId)
    items = items.filter((c) => c.programId === filters.programId);
  if (filters?.academicLevelId)
    items = items.filter((c) => c.academicLevelId === filters.academicLevelId);
  if (filters?.instructorId)
    items = items.filter((c) => c.instructorId === filters.instructorId);
  if (filters?.status) items = items.filter((c) => c.status === filters.status);
  if (filters?.language)
    items = items.filter((c) => c.language === filters.language);

  return items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function getCourseById(
  id: string
): Promise<DigitalCourseDocument | null> {
  const db = getAdminDb();
  const snap = await db.collection(COLLECTIONS.courses).doc(id).get();
  if (!snap.exists) return null;
  return mapCourse(snap.id, snap.data() ?? {});
}

export async function createCourse(params: {
  actorUid: string;
  actorRole: UserRole;
  input: {
    code: string;
    titleEs: string;
    titleEn: string;
    descriptionEs: string;
    descriptionEn: string;
    imageUrl: string | null;
    programId: string;
    academicLevelId: AcademicLevelId;
    curriculumVersionId: string | null;
    subjectIds: string[];
    instructorId: string | null;
    language: "es" | "en" | "bilingual";
    modality: Modality;
    estimatedDurationHours: number;
    accessPolicy: CourseAccessPolicy;
    allowedClassGroupIds: string[];
    enrollmentRequirements: string;
  };
}): Promise<DigitalCourseDocument> {
  const db = getAdminDb();
  const ref = db.collection(COLLECTIONS.courses).doc();
  const now = nowTimestamp();

  await ref.set({
    code: params.input.code,
    title: { es: params.input.titleEs, en: params.input.titleEn },
    description: {
      es: params.input.descriptionEs,
      en: params.input.descriptionEn,
    },
    imageUrl: params.input.imageUrl,
    programId: params.input.programId,
    academicLevelId: params.input.academicLevelId,
    curriculumVersionId: params.input.curriculumVersionId,
    subjectIds: params.input.subjectIds,
    instructorId: params.input.instructorId,
    language: params.input.language,
    modality: params.input.modality,
    estimatedDurationHours: params.input.estimatedDurationHours,
    accessPolicy: params.input.accessPolicy,
    allowedClassGroupIds: params.input.allowedClassGroupIds,
    enrollmentRequirements: params.input.enrollmentRequirements,
    status: "draft",
    publishedVersionNumber: 0,
    publishedAt: null,
    createdByUid: params.actorUid,
    createdAt: now,
    updatedAt: now,
  });

  await writeAuditLog({
    action: "course.created",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.courses,
    targetId: ref.id,
    summary: `Created digital course "${params.input.titleEn}" (${params.input.code})`,
    metadata: {
      programId: params.input.programId,
      academicLevelId: params.input.academicLevelId,
      accessPolicy: params.input.accessPolicy,
    },
  });

  return (await getCourseById(ref.id))!;
}

export async function updateCourse(params: {
  id: string;
  actorUid: string;
  actorRole: UserRole;
  updates: Partial<{
    titleEs: string;
    titleEn: string;
    descriptionEs: string;
    descriptionEn: string;
    imageUrl: string | null;
    instructorId: string | null;
    accessPolicy: CourseAccessPolicy;
    allowedClassGroupIds: string[];
    enrollmentRequirements: string;
    status: CourseStatus;
  }>;
}): Promise<DigitalCourseDocument> {
  const existing = await getCourseById(params.id);
  if (!existing) throw new Error("Course not found");

  const db = getAdminDb();
  const patch: Record<string, unknown> = { updatedAt: nowTimestamp() };

  if (params.updates.titleEs !== undefined || params.updates.titleEn !== undefined) {
    patch.title = {
      es: params.updates.titleEs ?? existing.title.es,
      en: params.updates.titleEn ?? existing.title.en,
    };
  }
  if (
    params.updates.descriptionEs !== undefined ||
    params.updates.descriptionEn !== undefined
  ) {
    patch.description = {
      es: params.updates.descriptionEs ?? existing.description.es,
      en: params.updates.descriptionEn ?? existing.description.en,
    };
  }
  if (params.updates.imageUrl !== undefined) patch.imageUrl = params.updates.imageUrl;
  if (params.updates.instructorId !== undefined)
    patch.instructorId = params.updates.instructorId;
  if (params.updates.accessPolicy !== undefined)
    patch.accessPolicy = params.updates.accessPolicy;
  if (params.updates.allowedClassGroupIds !== undefined)
    patch.allowedClassGroupIds = params.updates.allowedClassGroupIds;
  if (params.updates.enrollmentRequirements !== undefined)
    patch.enrollmentRequirements = params.updates.enrollmentRequirements;

  let auditAction: "course.updated" | "course.published" | "course.archived" =
    "course.updated";

  if (params.updates.status) {
    patch.status = params.updates.status;
    if (params.updates.status === "published" && existing.status !== "published") {
      patch.publishedVersionNumber = existing.publishedVersionNumber + 1;
      patch.publishedAt = nowTimestamp();
      auditAction = "course.published";
    } else if (params.updates.status === "archived") {
      auditAction = "course.archived";
    }
  }

  await db.collection(COLLECTIONS.courses).doc(params.id).update(patch);

  await writeAuditLog({
    action: auditAction,
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.courses,
    targetId: params.id,
    summary: `Updated digital course "${existing.title.en}" (${auditAction})`,
    metadata: { status: params.updates.status ?? existing.status },
  });

  return (await getCourseById(params.id))!;
}

export async function listCourseModules(
  courseId: string
): Promise<CourseModuleDocument[]> {
  const db = getAdminDb();
  const snap = await db
    .collection(COLLECTIONS.courseModules)
    .where("courseId", "==", courseId)
    .limit(100)
    .get();
  return snap.docs
    .map((doc) => mapModule(doc.id, doc.data()))
    .sort((a, b) => a.order - b.order);
}

export async function createCourseModule(params: {
  courseId: string;
  actorUid: string;
  actorRole: UserRole;
  input: Omit<CourseModuleDocument, "id" | "courseId" | "createdAt" | "updatedAt">;
}): Promise<CourseModuleDocument> {
  const db = getAdminDb();
  const ref = db.collection(COLLECTIONS.courseModules).doc();
  const now = nowTimestamp();

  await ref.set({
    courseId: params.courseId,
    ...params.input,
    createdAt: now,
    updatedAt: now,
  });

  await writeAuditLog({
    action: "course.module_saved",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.courseModules,
    targetId: ref.id,
    summary: `Created module "${params.input.title}" in course ${params.courseId}`,
    metadata: { courseId: params.courseId, order: params.input.order },
  });

  const snap = await ref.get();
  return mapModule(snap.id, snap.data() ?? {});
}

export async function listCourseLessons(
  courseId: string,
  moduleId?: string
): Promise<CourseLessonDocument[]> {
  const db = getAdminDb();
  const snap = await db
    .collection(COLLECTIONS.courseLessons)
    .where("courseId", "==", courseId)
    .limit(200)
    .get();

  let items = snap.docs.map((doc) => mapCourseLesson(doc.id, doc.data()));
  if (moduleId) items = items.filter((l) => l.moduleId === moduleId);
  return items.sort((a, b) => a.order - b.order);
}

export async function getCourseLessonById(
  lessonId: string
): Promise<CourseLessonDocument | null> {
  const db = getAdminDb();
  const snap = await db.collection(COLLECTIONS.courseLessons).doc(lessonId).get();
  if (!snap.exists) return null;
  return mapCourseLesson(snap.id, snap.data() ?? {});
}

export async function createCourseLesson(params: {
  courseId: string;
  actorUid: string;
  actorRole: UserRole;
  input: Omit<CourseLessonDocument, "id" | "courseId" | "createdAt" | "updatedAt">;
}): Promise<CourseLessonDocument> {
  const db = getAdminDb();
  const ref = db.collection(COLLECTIONS.courseLessons).doc();
  const now = nowTimestamp();

  await ref.set({
    courseId: params.courseId,
    ...params.input,
    createdAt: now,
    updatedAt: now,
  });

  await writeAuditLog({
    action: "course.lesson_saved",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.courseLessons,
    targetId: ref.id,
    summary: `Added lesson "${params.input.title}" to course ${params.courseId}`,
    metadata: {
      courseId: params.courseId,
      moduleId: params.input.moduleId,
      academicLessonId: params.input.academicLessonId,
      linkedAssessmentId: params.input.linkedAssessmentId,
    },
  });

  const snap = await ref.get();
  return mapCourseLesson(snap.id, snap.data() ?? {});
}

export async function listCourseAccessAssignments(filters?: {
  courseId?: string;
  studentId?: string;
  activeOnly?: boolean;
}): Promise<CourseAccessAssignmentDocument[]> {
  const db = getAdminDb();
  const snap = await db
    .collection(COLLECTIONS.courseAccessAssignments)
    .limit(300)
    .get();

  let items: CourseAccessAssignmentDocument[] = snap.docs.map((doc) => {
    const d = doc.data();
    return {
      id: doc.id,
      courseId: String(d.courseId ?? ""),
      studentId: String(d.studentId ?? ""),
      grantedByUid: String(d.grantedByUid ?? ""),
      status: d.status === "revoked" ? "revoked" : "active",
      notes: String(d.notes ?? ""),
      createdAt: toIsoString(d.createdAt) ?? "",
      updatedAt: toIsoString(d.updatedAt) ?? "",
    };
  });

  if (filters?.courseId)
    items = items.filter((a) => a.courseId === filters.courseId);
  if (filters?.studentId)
    items = items.filter((a) => a.studentId === filters.studentId);
  if (filters?.activeOnly) items = items.filter((a) => a.status === "active");
  return items;
}

export async function grantOrRevokeCourseAccess(params: {
  courseId: string;
  studentId: string;
  status: "active" | "revoked";
  notes: string;
  actorUid: string;
  actorRole: UserRole;
}): Promise<CourseAccessAssignmentDocument> {
  const db = getAdminDb();
  const docId = `${params.courseId}_${params.studentId}`;
  const ref = db.collection(COLLECTIONS.courseAccessAssignments).doc(docId);
  const existing = await ref.get();
  const now = nowTimestamp();

  await ref.set(
    {
      courseId: params.courseId,
      studentId: params.studentId,
      grantedByUid: params.actorUid,
      status: params.status,
      notes: params.notes,
      createdAt: existing.exists ? existing.data()?.createdAt ?? now : now,
      updatedAt: now,
    },
    { merge: true }
  );

  await writeAuditLog({
    action: "course.access_granted",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.courseAccessAssignments,
    targetId: docId,
    summary: `Set course access "${params.status}" for student ${params.studentId} on course ${params.courseId}`,
    metadata: { courseId: params.courseId, studentId: params.studentId, status: params.status },
  });

  const snap = await ref.get();
  const d = snap.data() ?? {};
  return {
    id: snap.id,
    courseId: String(d.courseId ?? params.courseId),
    studentId: String(d.studentId ?? params.studentId),
    grantedByUid: String(d.grantedByUid ?? params.actorUid),
    status: d.status === "revoked" ? "revoked" : "active",
    notes: String(d.notes ?? ""),
    createdAt: toIsoString(d.createdAt) ?? "",
    updatedAt: toIsoString(d.updatedAt) ?? "",
  };
}

export async function listCourseAccessRequests(filters?: {
  courseId?: string;
  studentId?: string;
  status?: CourseAccessRequestStatus;
}): Promise<CourseAccessRequestDocument[]> {
  const db = getAdminDb();
  const snap = await db.collection(COLLECTIONS.courseAccessRequests).limit(200).get();
  let items: CourseAccessRequestDocument[] = snap.docs.map((doc) => {
    const d = doc.data();
    return {
      id: doc.id,
      courseId: String(d.courseId ?? ""),
      studentId: String(d.studentId ?? ""),
      reason: String(d.reason ?? ""),
      status: (d.status as CourseAccessRequestStatus) ?? "pending",
      reviewedByUid:
        typeof d.reviewedByUid === "string" ? d.reviewedByUid : null,
      reviewNotes: String(d.reviewNotes ?? ""),
      reviewedAt: toIsoString(d.reviewedAt),
      createdAt: toIsoString(d.createdAt) ?? "",
      updatedAt: toIsoString(d.updatedAt) ?? "",
    };
  });

  if (filters?.courseId)
    items = items.filter((r) => r.courseId === filters.courseId);
  if (filters?.studentId)
    items = items.filter((r) => r.studentId === filters.studentId);
  if (filters?.status) items = items.filter((r) => r.status === filters.status);
  return items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function createCourseAccessRequest(params: {
  courseId: string;
  studentId: string;
  reason: string;
  actorRole: UserRole;
}): Promise<CourseAccessRequestDocument> {
  const course = await getCourseById(params.courseId);
  if (!course || course.status !== "published") {
    throw new Error("Course is not available for access requests");
  }

  const db = getAdminDb();
  const ref = db.collection(COLLECTIONS.courseAccessRequests).doc();
  const now = nowTimestamp();

  await ref.set({
    courseId: params.courseId,
    studentId: params.studentId,
    reason: params.reason,
    status: "pending",
    reviewedByUid: null,
    reviewNotes: "",
    reviewedAt: null,
    createdAt: now,
    updatedAt: now,
  });

  await writeAuditLog({
    action: "course.access_requested",
    actorUid: params.studentId,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.courseAccessRequests,
    targetId: ref.id,
    summary: `Student requested access to course "${course.title.en}"`,
    metadata: { courseId: params.courseId },
  });

  const snap = await ref.get();
  const d = snap.data() ?? {};
  return {
    id: snap.id,
    courseId: String(d.courseId ?? params.courseId),
    studentId: String(d.studentId ?? params.studentId),
    reason: String(d.reason ?? ""),
    status: "pending",
    reviewedByUid: null,
    reviewNotes: "",
    reviewedAt: null,
    createdAt: toIsoString(d.createdAt) ?? "",
    updatedAt: toIsoString(d.updatedAt) ?? "",
  };
}

export async function decideCourseAccessRequest(params: {
  requestId: string;
  decision: "approved" | "rejected";
  reviewNotes: string;
  actorUid: string;
  actorRole: UserRole;
}): Promise<CourseAccessRequestDocument> {
  const db = getAdminDb();
  const ref = db.collection(COLLECTIONS.courseAccessRequests).doc(params.requestId);
  const snap = await ref.get();
  if (!snap.exists) throw new Error("Course access request not found");

  const d = snap.data() ?? {};
  const courseId = String(d.courseId ?? "");
  const studentId = String(d.studentId ?? "");
  const now = nowTimestamp();

  await db.runTransaction(async (tx) => {
    tx.update(ref, {
      status: params.decision,
      reviewedByUid: params.actorUid,
      reviewNotes: params.reviewNotes,
      reviewedAt: now,
      updatedAt: now,
    });

    if (params.decision === "approved") {
      const assignRef = db
        .collection(COLLECTIONS.courseAccessAssignments)
        .doc(`${courseId}_${studentId}`);
      tx.set(
        assignRef,
        {
          courseId,
          studentId,
          grantedByUid: params.actorUid,
          status: "active",
          notes: `Approved via access request ${params.requestId}`,
          createdAt: now,
          updatedAt: now,
        },
        { merge: true }
      );
    }
  });

  await writeAuditLog({
    action: "course.access_decided",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.courseAccessRequests,
    targetId: params.requestId,
    summary: `Course access request ${params.decision} for student ${studentId}`,
    metadata: { courseId, studentId, decision: params.decision },
  });

  const updated = await ref.get();
  const ud = updated.data() ?? {};
  return {
    id: updated.id,
    courseId,
    studentId,
    reason: String(ud.reason ?? ""),
    status: params.decision,
    reviewedByUid: params.actorUid,
    reviewNotes: params.reviewNotes,
    reviewedAt: toIsoString(ud.reviewedAt),
    createdAt: toIsoString(ud.createdAt) ?? "",
    updatedAt: toIsoString(ud.updatedAt) ?? "",
  };
}

export async function resolveUserAccessMemberships(user: UserDocument): Promise<{
  enrolledProgramIds: string[];
  assignedClassGroupIds: string[];
  explicitlyAuthorizedCourseIds: string[];
  teacherAssignedProgramIds: string[];
}> {
  if (user.role === "teacher") {
    const teacher = await getTeacherByUserId(user.uid).catch(() => null);
    return {
      enrolledProgramIds: [],
      assignedClassGroupIds: [],
      explicitlyAuthorizedCourseIds: [],
      teacherAssignedProgramIds: teacher?.assignedProgramIds ?? [],
    };
  }

  if (user.role === "student") {
    const [enrollments, classAssigns, explicitAssigns] = await Promise.all([
      listEnrollments({ studentId: user.uid, limit: 30 }).catch(() => ({
        items: [],
        nextCursor: null,
      })),
      listClassAssignments({ studentId: user.uid, activeOnly: true }).catch(
        () => []
      ),
      listCourseAccessAssignments({
        studentId: user.uid,
        activeOnly: true,
      }).catch(() => []),
    ]);

    return {
      enrolledProgramIds: enrollments.items
        .filter((e) => e.enrollmentStatus === "active")
        .map((e) => e.programId),
      assignedClassGroupIds: classAssigns.map((a) => a.classGroupId),
      explicitlyAuthorizedCourseIds: explicitAssigns.map((a) => a.courseId),
      teacherAssignedProgramIds: [],
    };
  }

  return {
    enrolledProgramIds: [],
    assignedClassGroupIds: [],
    explicitlyAuthorizedCourseIds: [],
    teacherAssignedProgramIds: [],
  };
}
