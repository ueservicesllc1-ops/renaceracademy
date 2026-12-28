import { getAdminDb } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { nowTimestamp, toIsoString } from "@/lib/firebase/timestamps";
import type { UserRole } from "@/lib/auth/roles";
import type { AcademicLevelId, UserDocument } from "@/lib/db/models";
import type { ResourceVisibility } from "@/lib/db/academic-models";
import type {
  CampusMediaScope,
  CourseQuizDocument,
  CourseUnitDocument,
  MediaAssetDocument,
  QuizAttemptAnswer,
  QuizAttemptDocument,
  QuizQuestion,
  QuizType,
} from "@/lib/db/campus-models";
import type { CourseStatus } from "@/lib/db/lms-models";
import {
  canStudentAttemptQuiz,
  gradeQuizAttempt,
  validateCampusMediaPolicy,
} from "@/lib/lms/campus-engine";
import {
  buildCampusMediaStorageKey,
  canUserAccessResource,
  createSignedB2DownloadUrl,
  createSignedB2UploadUrl,
  verifyB2ObjectExists,
} from "@/lib/storage/b2-storage";
import { DomainError } from "@/lib/db/errors";
import { writeAuditLog } from "./audit-logs.repository";
import { getCourseById } from "./courses.repository";

// -----------------------------------------------------------------------------
// 1. Secure Backblaze B2 Campus Media Assets
// -----------------------------------------------------------------------------

function mapMediaAsset(
  id: string,
  d: Record<string, unknown>
): MediaAssetDocument {
  return {
    id,
    scope: (d.scope as CampusMediaScope) ?? "resource_library",
    ownerId: String(d.ownerId ?? ""),
    programId: String(d.programId ?? ""),
    academicLevelId: (d.academicLevelId as AcademicLevelId) ?? null,
    title: String(d.title ?? ""),
    fileName: String(d.fileName ?? ""),
    safeFileName: String(d.safeFileName ?? ""),
    mimeType: String(d.mimeType ?? ""),
    fileSizeBytes: Number(d.fileSizeBytes ?? 0),
    verifiedSizeBytes:
      typeof d.verifiedSizeBytes === "number" ? d.verifiedSizeBytes : null,
    storageKey: String(d.storageKey ?? ""),
    uploadStatus:
      (d.uploadStatus as MediaAssetDocument["uploadStatus"]) ?? "pending_upload",
    uploadExpiresAt:
      typeof d.uploadExpiresAt === "string" ? d.uploadExpiresAt : null,
    etag: typeof d.etag === "string" ? d.etag : null,
    visibility: (d.visibility as ResourceVisibility) ?? "enrolled_students",
    uploadedByUid: String(d.uploadedByUid ?? ""),
    createdAt: toIsoString(d.createdAt) ?? "",
    updatedAt: toIsoString(d.updatedAt) ?? "",
  };
}

export async function getMediaAssetById(
  id: string
): Promise<MediaAssetDocument | null> {
  const db = getAdminDb();
  const snap = await db.collection(COLLECTIONS.mediaAssets).doc(id).get();
  if (!snap.exists) return null;
  return mapMediaAsset(snap.id, snap.data() ?? {});
}

export async function initiateCampusMediaUpload(params: {
  scope: CampusMediaScope;
  ownerId: string;
  programId: string;
  academicLevelId: AcademicLevelId | null;
  title: string;
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
  visibility: ResourceVisibility;
  actorUid: string;
}): Promise<{
  asset: Omit<MediaAssetDocument, "storageKey">;
  upload: ReturnType<typeof createSignedB2UploadUrl>;
}> {
  const check = validateCampusMediaPolicy({
    scope: params.scope,
    fileName: params.fileName,
    mimeType: params.mimeType,
    fileSizeBytes: params.fileSizeBytes,
  });
  if (!check.valid) {
    throw new DomainError("MEDIA_POLICY_VIOLATION", check.error ?? "Invalid file", 400);
  }

  const db = getAdminDb();
  const ref = db.collection(COLLECTIONS.mediaAssets).doc();
  const storageKey = buildCampusMediaStorageKey({
    scope: params.scope,
    ownerId: params.ownerId,
    assetId: ref.id,
    safeFileName: check.safeFileName,
  });

  const upload = createSignedB2UploadUrl({
    storageKey,
    contentType: params.mimeType.trim().toLowerCase(),
    expiresInSeconds: 300,
  });

  const now = nowTimestamp();
  await ref.set({
    scope: params.scope,
    ownerId: params.ownerId,
    programId: params.programId,
    academicLevelId: params.academicLevelId,
    title: params.title,
    fileName: params.fileName,
    safeFileName: check.safeFileName,
    mimeType: params.mimeType.trim().toLowerCase(),
    fileSizeBytes: params.fileSizeBytes,
    verifiedSizeBytes: null,
    storageKey,
    uploadStatus: upload.configured ? "pending_upload" : "upload_failed",
    uploadExpiresAt: upload.expiresAt,
    etag: null,
    visibility: params.visibility,
    uploadedByUid: params.actorUid,
    createdAt: now,
    updatedAt: now,
  });

  const saved = (await getMediaAssetById(ref.id))!;
  const { storageKey: _k, ...safeAsset } = saved;
  void _k;
  return { asset: safeAsset, upload };
}

export async function completeCampusMediaUpload(params: {
  mediaAssetId: string;
  actorUid: string;
  actorRole: UserRole;
  fetchImpl?: typeof fetch;
}): Promise<Omit<MediaAssetDocument, "storageKey">> {
  const existing = await getMediaAssetById(params.mediaAssetId);
  if (!existing) {
    throw new DomainError("MEDIA_NOT_FOUND", "Media asset record not found", 404);
  }
  if (existing.uploadStatus === "uploaded") {
    const { storageKey: _k, ...safe } = existing;
    void _k;
    return safe;
  }

  const verification = await verifyB2ObjectExists({
    storageKey: existing.storageKey,
    fetchImpl: params.fetchImpl,
  });

  const db = getAdminDb();
  const ref = db.collection(COLLECTIONS.mediaAssets).doc(existing.id);
  const now = nowTimestamp();

  if (!verification.configured || !verification.exists) {
    await ref.update({ uploadStatus: "upload_failed", updatedAt: now });
    throw new DomainError(
      "MEDIA_VERIFICATION_FAILED",
      verification.error ?? "Uploaded media could not be verified in private storage",
      422
    );
  }

  await ref.update({
    uploadStatus: "uploaded",
    verifiedSizeBytes: verification.contentLength,
    etag: verification.etag,
    updatedAt: now,
  });

  await writeAuditLog({
    action: "campus.media_uploaded",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.mediaAssets,
    targetId: existing.id,
    summary: `Verified private B2 upload for ${existing.scope} (${existing.safeFileName})`,
    metadata: {
      scope: existing.scope,
      ownerId: existing.ownerId,
      verifiedSizeBytes: verification.contentLength,
    },
  });

  const updated = (await getMediaAssetById(existing.id))!;
  const { storageKey: _k, ...safe } = updated;
  void _k;
  return safe;
}

export async function getSignedCampusMediaUrl(params: {
  mediaAssetId: string;
  user: UserDocument;
  enrolledProgramIds: string[];
  assignedProgramIds: string[];
}): Promise<{
  configured: boolean;
  url: string | null;
  expiresInSeconds: number;
  mimeType: string;
  title: string;
}> {
  const asset = await getMediaAssetById(params.mediaAssetId);
  if (!asset) {
    throw new DomainError("MEDIA_NOT_FOUND", "Media asset not found", 404);
  }
  if (asset.uploadStatus !== "uploaded") {
    throw new DomainError(
      "MEDIA_NOT_READY",
      `Media asset is not available (status: ${asset.uploadStatus})`,
      400
    );
  }

  const isUploader = asset.uploadedByUid === params.user.uid;
  const isAdmin =
    params.user.role === "super_admin" ||
    params.user.role === "general_director" ||
    params.user.role === "academic_director" ||
    params.user.role === "academic_coordinator" ||
    params.user.role === "admin_staff";

  // Strict privacy for student practical submissions: never readable by other students or unrelated parents
  let allowed = false;
  if (asset.scope === "assignment_submission") {
    allowed =
      isUploader ||
      isAdmin ||
      (params.user.role === "teacher" &&
        (params.assignedProgramIds.length === 0 ||
          params.assignedProgramIds.includes(asset.programId)));
  } else {
    allowed =
      isUploader ||
      canUserAccessResource({
        user: params.user,
        resource: { visibility: asset.visibility, programId: asset.programId },
        enrolledProgramIds: params.enrolledProgramIds,
        assignedProgramIds: params.assignedProgramIds,
      });
  }

  if (!allowed) {
    throw new DomainError(
      "MEDIA_ACCESS_DENIED",
      "You are not authorized to access this private media asset",
      403
    );
  }

  const signed = createSignedB2DownloadUrl({
    storageKey: asset.storageKey,
    expiresInSeconds: 300,
  });
  return {
    ...signed,
    mimeType: asset.mimeType,
    title: asset.title,
  };
}

// -----------------------------------------------------------------------------
// 2. Course Units (Optional Grouping Layer between Modules & Lessons)
// -----------------------------------------------------------------------------

function mapUnit(id: string, d: Record<string, unknown>): CourseUnitDocument {
  return {
    id,
    courseId: String(d.courseId ?? ""),
    moduleId: String(d.moduleId ?? ""),
    title: String(d.title ?? ""),
    description: String(d.description ?? ""),
    order: Number(d.order ?? 1),
    learningObjectives: Array.isArray(d.learningObjectives)
      ? d.learningObjectives.map(String)
      : [],
    prerequisiteUnitId:
      typeof d.prerequisiteUnitId === "string" ? d.prerequisiteUnitId : null,
    status: (d.status as CourseStatus) ?? "draft",
    createdAt: toIsoString(d.createdAt) ?? "",
    updatedAt: toIsoString(d.updatedAt) ?? "",
  };
}

export async function listCourseUnits(
  courseId: string,
  publishedOnly = false
): Promise<CourseUnitDocument[]> {
  const db = getAdminDb();
  const snap = await db
    .collection(COLLECTIONS.courseUnits)
    .where("courseId", "==", courseId)
    .limit(150)
    .get();
  let items = snap.docs.map((doc) => mapUnit(doc.id, doc.data()));
  if (publishedOnly) items = items.filter((u) => u.status === "published");
  return items.sort((a, b) => a.order - b.order);
}

export async function saveCourseUnit(params: {
  id?: string;
  courseId: string;
  moduleId: string;
  title: string;
  description: string;
  order: number;
  learningObjectives: string[];
  prerequisiteUnitId: string | null;
  status: CourseStatus;
  actorUid: string;
  actorRole: UserRole;
}): Promise<CourseUnitDocument> {
  const db = getAdminDb();
  const ref = params.id
    ? db.collection(COLLECTIONS.courseUnits).doc(params.id)
    : db.collection(COLLECTIONS.courseUnits).doc();
  const now = nowTimestamp();

  await ref.set(
    {
      courseId: params.courseId,
      moduleId: params.moduleId,
      title: params.title,
      description: params.description,
      order: params.order,
      learningObjectives: params.learningObjectives,
      prerequisiteUnitId: params.prerequisiteUnitId,
      status: params.status,
      ...(params.id ? {} : { createdAt: now }),
      updatedAt: now,
    },
    { merge: true }
  );

  await writeAuditLog({
    action: "campus.unit_saved",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.courseUnits,
    targetId: ref.id,
    summary: `Saved course unit "${params.title}" in course ${params.courseId}`,
  });

  const snap = await ref.get();
  return mapUnit(snap.id, snap.data() ?? {});
}

// -----------------------------------------------------------------------------
// 3. Quizzes, Examinations & Attempts
// -----------------------------------------------------------------------------

function mapQuiz(id: string, d: Record<string, unknown>): CourseQuizDocument {
  const questions: QuizQuestion[] = Array.isArray(d.questions)
    ? (d.questions as QuizQuestion[])
    : [];
  const totalPoints = questions.reduce((sum, q) => sum + Number(q.points ?? 0), 0);
  return {
    id,
    courseId: String(d.courseId ?? ""),
    moduleId: typeof d.moduleId === "string" ? d.moduleId : null,
    lessonId: typeof d.lessonId === "string" ? d.lessonId : null,
    programId: String(d.programId ?? ""),
    academicLevelId: (d.academicLevelId as AcademicLevelId) ?? "initiation",
    title: String(d.title ?? ""),
    description: String(d.description ?? ""),
    quizType: (d.quizType as QuizType) ?? "quiz",
    questions,
    totalPoints,
    passingPercentage: Number(d.passingPercentage ?? 70),
    maxAttempts: Number(d.maxAttempts ?? 3),
    timeLimitMinutes:
      typeof d.timeLimitMinutes === "number" ? d.timeLimitMinutes : null,
    status: (d.status as CourseStatus) ?? "draft",
    createdByUid: String(d.createdByUid ?? ""),
    createdAt: toIsoString(d.createdAt) ?? "",
    updatedAt: toIsoString(d.updatedAt) ?? "",
  };
}

export async function getCourseQuizById(
  quizId: string
): Promise<CourseQuizDocument | null> {
  const db = getAdminDb();
  const snap = await db.collection(COLLECTIONS.courseQuizzes).doc(quizId).get();
  if (!snap.exists) return null;
  return mapQuiz(snap.id, snap.data() ?? {});
}

export async function listCourseQuizzes(
  courseId: string,
  publishedOnly = false
): Promise<CourseQuizDocument[]> {
  const db = getAdminDb();
  const snap = await db
    .collection(COLLECTIONS.courseQuizzes)
    .where("courseId", "==", courseId)
    .limit(100)
    .get();
  let items = snap.docs.map((doc) => mapQuiz(doc.id, doc.data()));
  if (publishedOnly) items = items.filter((q) => q.status === "published");
  return items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function saveCourseQuiz(params: {
  id?: string;
  courseId: string;
  moduleId: string | null;
  lessonId: string | null;
  title: string;
  description: string;
  quizType: QuizType;
  questions: QuizQuestion[];
  passingPercentage: number;
  maxAttempts: number;
  timeLimitMinutes: number | null;
  status: CourseStatus;
  actorUid: string;
  actorRole: UserRole;
}): Promise<CourseQuizDocument> {
  const course = await getCourseById(params.courseId);
  if (!course) throw new DomainError("COURSE_NOT_FOUND", "Course not found", 404);

  const db = getAdminDb();
  const ref = params.id
    ? db.collection(COLLECTIONS.courseQuizzes).doc(params.id)
    : db.collection(COLLECTIONS.courseQuizzes).doc();
  const now = nowTimestamp();
  const totalPoints = params.questions.reduce((sum, q) => sum + q.points, 0);

  await ref.set(
    {
      courseId: course.id,
      moduleId: params.moduleId,
      lessonId: params.lessonId,
      programId: course.programId,
      academicLevelId: course.academicLevelId,
      title: params.title,
      description: params.description,
      quizType: params.quizType,
      questions: params.questions,
      totalPoints,
      passingPercentage: params.passingPercentage,
      maxAttempts: params.maxAttempts,
      timeLimitMinutes: params.timeLimitMinutes,
      status: params.status,
      ...(params.id ? {} : { createdByUid: params.actorUid, createdAt: now }),
      updatedAt: now,
    },
    { merge: true }
  );

  await writeAuditLog({
    action: params.status === "published" ? "campus.quiz_published" : "campus.quiz_saved",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.courseQuizzes,
    targetId: ref.id,
    summary: `Saved ${params.quizType} "${params.title}" (${params.status})`,
  });

  return (await getCourseQuizById(ref.id))!;
}

function mapAttempt(
  id: string,
  d: Record<string, unknown>
): QuizAttemptDocument {
  return {
    id,
    quizId: String(d.quizId ?? ""),
    courseId: String(d.courseId ?? ""),
    studentId: String(d.studentId ?? ""),
    attemptNumber: Number(d.attemptNumber ?? 1),
    answers: Array.isArray(d.answers) ? (d.answers as QuizAttemptAnswer[]) : [],
    autoGradedPoints: Number(d.autoGradedPoints ?? 0),
    manualGradedPoints: Number(d.manualGradedPoints ?? 0),
    totalPoints: Number(d.totalPoints ?? 0),
    percentageScore: Number(d.percentageScore ?? 0),
    passed: Boolean(d.passed),
    requiresManualGrading: Boolean(d.requiresManualGrading),
    status: d.status === "graded" ? "graded" : "submitted",
    teacherFeedback: String(d.teacherFeedback ?? ""),
    gradedByUid: typeof d.gradedByUid === "string" ? d.gradedByUid : null,
    gradedAt: toIsoString(d.gradedAt),
    submittedAt: toIsoString(d.submittedAt) ?? "",
    updatedAt: toIsoString(d.updatedAt) ?? "",
  };
}

export async function listQuizAttempts(filters: {
  quizId?: string;
  studentId?: string;
  courseId?: string;
}): Promise<QuizAttemptDocument[]> {
  const db = getAdminDb();
  let q: FirebaseFirestore.Query = db.collection(COLLECTIONS.quizAttempts);
  if (filters.quizId) q = q.where("quizId", "==", filters.quizId);
  if (filters.studentId) q = q.where("studentId", "==", filters.studentId);
  if (filters.courseId) q = q.where("courseId", "==", filters.courseId);
  const snap = await q.limit(100).get();
  return snap.docs
    .map((doc) => mapAttempt(doc.id, doc.data()))
    .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
}

export async function submitStudentQuizAttempt(params: {
  quizId: string;
  studentId: string;
  answers: QuizAttemptAnswer[];
}): Promise<QuizAttemptDocument> {
  const quiz = await getCourseQuizById(params.quizId);
  if (!quiz) throw new DomainError("QUIZ_NOT_FOUND", "Quiz not found", 404);

  const prior = await listQuizAttempts({
    quizId: quiz.id,
    studentId: params.studentId,
  });
  const allowed = canStudentAttemptQuiz({
    quiz,
    previousAttemptsCount: prior.length,
  });
  if (!allowed.allowed) {
    throw new DomainError(
      "QUIZ_ATTEMPT_DENIED",
      allowed.reason ?? "Cannot attempt quiz",
      400
    );
  }

  const graded = gradeQuizAttempt({ quiz, answers: params.answers });
  const db = getAdminDb();
  const ref = db.collection(COLLECTIONS.quizAttempts).doc();
  const now = nowTimestamp();

  await ref.set({
    quizId: quiz.id,
    courseId: quiz.courseId,
    studentId: params.studentId,
    attemptNumber: prior.length + 1,
    answers: params.answers,
    autoGradedPoints: graded.autoGradedPoints,
    manualGradedPoints: 0,
    totalPoints: graded.totalPoints,
    percentageScore: graded.percentageScore,
    passed: graded.passed,
    requiresManualGrading: graded.requiresManualGrading,
    status: graded.status,
    teacherFeedback: "",
    gradedByUid: null,
    gradedAt: graded.status === "graded" ? now : null,
    submittedAt: now,
    updatedAt: now,
  });

  const snap = await ref.get();
  return mapAttempt(snap.id, snap.data() ?? {});
}

export async function gradeQuizAttemptManual(params: {
  attemptId: string;
  manualGradedPoints: number;
  teacherFeedback: string;
  actorUid: string;
  actorRole: UserRole;
}): Promise<QuizAttemptDocument> {
  const db = getAdminDb();
  const ref = db.collection(COLLECTIONS.quizAttempts).doc(params.attemptId);
  const snap = await ref.get();
  if (!snap.exists) throw new DomainError("ATTEMPT_NOT_FOUND", "Quiz attempt not found", 404);

  const existing = mapAttempt(snap.id, snap.data() ?? {});
  const quiz = await getCourseQuizById(existing.quizId);
  const passingThreshold = quiz?.passingPercentage ?? 70;
  const combinedPoints = Math.min(
    existing.autoGradedPoints + params.manualGradedPoints,
    existing.totalPoints
  );
  const percentageScore =
    existing.totalPoints > 0
      ? Math.round((combinedPoints / existing.totalPoints) * 100)
      : 0;
  const passed = percentageScore >= passingThreshold;
  const now = nowTimestamp();

  await ref.update({
    manualGradedPoints: params.manualGradedPoints,
    percentageScore,
    passed,
    status: "graded",
    teacherFeedback: params.teacherFeedback,
    gradedByUid: params.actorUid,
    gradedAt: now,
    updatedAt: now,
  });

  await writeAuditLog({
    action: "campus.quiz_graded",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.quizAttempts,
    targetId: existing.id,
    summary: `Graded quiz attempt ${existing.id} (${percentageScore}%, ${passed ? "passed" : "not passed"})`,
  });

  const updated = await ref.get();
  return mapAttempt(updated.id, updated.data() ?? {});
}

// -----------------------------------------------------------------------------
// 4. Digital Music Resource Library (Authorized Read)
// -----------------------------------------------------------------------------

export interface AuthorizedLibraryItem {
  id: string;
  source: "academic_resource" | "media_asset";
  title: string;
  programId: string;
  academicLevelId: string | null;
  resourceType: string;
  mimeType: string | null;
  fileName: string | null;
  visibility: ResourceVisibility;
  hasDownloadableBinary: boolean;
  externalUrl: string | null;
  createdAt: string;
}

export async function listAuthorizedLibraryResources(params: {
  user: UserDocument;
  enrolledProgramIds: string[];
  assignedProgramIds: string[];
  programId?: string;
  resourceType?: string;
  search?: string;
}): Promise<AuthorizedLibraryItem[]> {
  const db = getAdminDb();
  const [resSnap, mediaSnap] = await Promise.all([
    db.collection(COLLECTIONS.academicResources).limit(200).get(),
    db
      .collection(COLLECTIONS.mediaAssets)
      .where("scope", "==", "resource_library")
      .where("uploadStatus", "==", "uploaded")
      .limit(200)
      .get(),
  ]);

  const items: AuthorizedLibraryItem[] = [];

  for (const doc of resSnap.docs) {
    const d = doc.data();
    const visibility = (d.visibility as ResourceVisibility) ?? "enrolled_students";
    const programId = String(d.programId ?? "");
    if (
      !canUserAccessResource({
        user: params.user,
        resource: { visibility, programId },
        enrolledProgramIds: params.enrolledProgramIds,
        assignedProgramIds: params.assignedProgramIds,
      })
    ) {
      continue;
    }
    items.push({
      id: doc.id,
      source: "academic_resource",
      title: String(d.title ?? ""),
      programId,
      academicLevelId:
        typeof d.academicLevelId === "string" ? d.academicLevelId : null,
      resourceType: String(d.resourceType ?? "pdf"),
      mimeType: typeof d.mimeType === "string" ? d.mimeType : null,
      fileName: typeof d.fileName === "string" ? d.fileName : null,
      visibility,
      hasDownloadableBinary: Boolean(d.storageKey),
      externalUrl: typeof d.externalUrl === "string" ? d.externalUrl : null,
      createdAt: toIsoString(d.createdAt) ?? "",
    });
  }

  for (const doc of mediaSnap.docs) {
    const asset = mapMediaAsset(doc.id, doc.data());
    if (
      !canUserAccessResource({
        user: params.user,
        resource: { visibility: asset.visibility, programId: asset.programId },
        enrolledProgramIds: params.enrolledProgramIds,
        assignedProgramIds: params.assignedProgramIds,
      })
    ) {
      continue;
    }
    const rType = asset.mimeType.startsWith("audio/")
      ? "audio"
      : asset.mimeType.startsWith("video/")
        ? "video"
        : asset.mimeType === "application/pdf"
          ? "sheet_music"
          : "reference";
    items.push({
      id: asset.id,
      source: "media_asset",
      title: asset.title,
      programId: asset.programId,
      academicLevelId: asset.academicLevelId,
      resourceType: rType,
      mimeType: asset.mimeType,
      fileName: asset.fileName,
      visibility: asset.visibility,
      hasDownloadableBinary: true,
      externalUrl: null,
      createdAt: asset.createdAt,
    });
  }

  let filtered = items;
  if (params.programId) {
    filtered = filtered.filter((i) => i.programId === params.programId);
  }
  if (params.resourceType) {
    filtered = filtered.filter((i) => i.resourceType === params.resourceType);
  }
  if (params.search?.trim()) {
    const q = params.search.trim().toLowerCase();
    filtered = filtered.filter(
      (i) =>
        i.title.toLowerCase().includes(q) ||
        (i.fileName ?? "").toLowerCase().includes(q)
    );
  }

  return filtered.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
