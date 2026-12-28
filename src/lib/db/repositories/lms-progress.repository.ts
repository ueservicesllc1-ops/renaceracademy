import { getAdminDb } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { nowTimestamp, toIsoString } from "@/lib/firebase/timestamps";
import type { UserRole } from "@/lib/auth/roles";
import type {
  LessonCompletionMethod,
  StudentCourseProgressDocument,
  StudentLessonProgressDocument,
} from "@/lib/db/lms-models";
import { calculateCourseCompletion } from "@/lib/lms/lms-engine";
import { writeAuditLog } from "./audit-logs.repository";
import { createInAppNotification } from "./notifications.repository";
import { getCourseById, listCourseLessons } from "./courses.repository";

function mapCourseProgress(
  id: string,
  d: Record<string, unknown>
): StudentCourseProgressDocument {
  return {
    id,
    courseId: String(d.courseId ?? ""),
    studentId: String(d.studentId ?? ""),
    startedAt: toIsoString(d.startedAt) ?? "",
    completedAt: toIsoString(d.completedAt),
    isCompleted: Boolean(d.isCompleted),
    completionPercentage: Number(d.completionPercentage ?? 0),
    completedRequiredLessonsCount: Number(d.completedRequiredLessonsCount ?? 0),
    totalRequiredLessonsCount: Number(d.totalRequiredLessonsCount ?? 0),
    lastLessonId: typeof d.lastLessonId === "string" ? d.lastLessonId : null,
    lastActivityAt: toIsoString(d.lastActivityAt) ?? "",
    courseVersionAtStart: Number(d.courseVersionAtStart ?? 1),
    updatedAt: toIsoString(d.updatedAt) ?? "",
  };
}

function mapLessonProgress(
  id: string,
  d: Record<string, unknown>
): StudentLessonProgressDocument {
  return {
    id,
    courseId: String(d.courseId ?? ""),
    moduleId: String(d.moduleId ?? ""),
    lessonId: String(d.lessonId ?? ""),
    studentId: String(d.studentId ?? ""),
    openedAt: toIsoString(d.openedAt) ?? "",
    completed: Boolean(d.completed),
    completedAt: toIsoString(d.completedAt),
    completionMethod:
      typeof d.completionMethod === "string"
        ? (d.completionMethod as LessonCompletionMethod)
        : null,
    playbackPositionSeconds: Number(d.playbackPositionSeconds ?? 0),
    lastActivityAt: toIsoString(d.lastActivityAt) ?? "",
    updatedAt: toIsoString(d.updatedAt) ?? "",
  };
}

export async function listStudentCourseProgress(filters?: {
  courseId?: string;
  studentId?: string;
  limit?: number;
}): Promise<StudentCourseProgressDocument[]> {
  const db = getAdminDb();
  const snap = await db
    .collection(COLLECTIONS.studentCourseProgress)
    .limit(filters?.limit ?? 300)
    .get();

  let items = snap.docs.map((doc) => mapCourseProgress(doc.id, doc.data()));
  if (filters?.courseId)
    items = items.filter((p) => p.courseId === filters.courseId);
  if (filters?.studentId)
    items = items.filter((p) => p.studentId === filters.studentId);
  return items.sort((a, b) => b.lastActivityAt.localeCompare(a.lastActivityAt));
}

export async function listStudentLessonProgress(filters?: {
  courseId?: string;
  studentId?: string;
  lessonId?: string;
  limit?: number;
}): Promise<StudentLessonProgressDocument[]> {
  const db = getAdminDb();
  const snap = await db
    .collection(COLLECTIONS.studentLessonProgress)
    .limit(filters?.limit ?? 400)
    .get();

  let items = snap.docs.map((doc) => mapLessonProgress(doc.id, doc.data()));
  if (filters?.courseId)
    items = items.filter((p) => p.courseId === filters.courseId);
  if (filters?.studentId)
    items = items.filter((p) => p.studentId === filters.studentId);
  if (filters?.lessonId)
    items = items.filter((p) => p.lessonId === filters.lessonId);
  return items.sort((a, b) => b.lastActivityAt.localeCompare(a.lastActivityAt));
}

/**
 * Idempotent lesson progress tracker.
 * - Deterministic document IDs prevent duplicate progress on revisits.
 * - Opening a lesson or saving playback position NEVER marks the lesson completed.
 * - Explicit completion recalculates course completion strictly over published required lessons.
 */
export async function recordLessonActivity(params: {
  courseId: string;
  moduleId: string;
  lessonId: string;
  studentId: string;
  actorUid: string;
  actorRole: UserRole;
  action: "open" | "save_playback" | "complete";
  playbackPositionSeconds?: number;
  completionMethod?: LessonCompletionMethod;
}): Promise<{
  lessonProgress: StudentLessonProgressDocument;
  courseProgress: StudentCourseProgressDocument;
}> {
  const course = await getCourseById(params.courseId);
  if (!course) throw new Error("Course not found");

  const db = getAdminDb();
  const lessonProgId = `${params.courseId}_${params.lessonId}_${params.studentId}`;
  const courseProgId = `${params.courseId}_${params.studentId}`;
  const lessonRef = db
    .collection(COLLECTIONS.studentLessonProgress)
    .doc(lessonProgId);
  const courseRef = db
    .collection(COLLECTIONS.studentCourseProgress)
    .doc(courseProgId);
  const now = nowTimestamp();

  const existingLessonSnap = await lessonRef.get();
  const existingLesson = existingLessonSnap.exists
    ? mapLessonProgress(existingLessonSnap.id, existingLessonSnap.data() ?? {})
    : null;

  const isAlreadyCompleted = Boolean(existingLesson?.completed);
  const nextCompleted =
    params.action === "complete" ? true : isAlreadyCompleted;

  await lessonRef.set(
    {
      courseId: params.courseId,
      moduleId: params.moduleId,
      lessonId: params.lessonId,
      studentId: params.studentId,
      openedAt: existingLessonSnap.exists
        ? existingLessonSnap.data()?.openedAt ?? now
        : now,
      completed: nextCompleted,
      completedAt:
        params.action === "complete" && !isAlreadyCompleted
          ? now
          : existingLessonSnap.data()?.completedAt ?? null,
      completionMethod:
        params.action === "complete"
          ? params.completionMethod ?? "student_confirm"
          : existingLesson?.completionMethod ?? null,
      playbackPositionSeconds:
        typeof params.playbackPositionSeconds === "number"
          ? params.playbackPositionSeconds
          : existingLesson?.playbackPositionSeconds ?? 0,
      lastActivityAt: now,
      updatedAt: now,
    },
    { merge: true }
  );

  // Recalculate course completion across published required lessons
  const [courseLessons, allLessonProgress, existingCourseSnap] =
    await Promise.all([
      listCourseLessons(params.courseId),
      listStudentLessonProgress({
        courseId: params.courseId,
        studentId: params.studentId,
      }),
      courseRef.get(),
    ]);

  const summary = calculateCourseCompletion(courseLessons, allLessonProgress);
  const wasCompleted = Boolean(existingCourseSnap.data()?.isCompleted);

  await courseRef.set(
    {
      courseId: params.courseId,
      studentId: params.studentId,
      startedAt: existingCourseSnap.exists
        ? existingCourseSnap.data()?.startedAt ?? now
        : now,
      isCompleted: summary.isCompleted,
      completedAt:
        summary.isCompleted && !wasCompleted
          ? now
          : existingCourseSnap.data()?.completedAt ?? null,
      completionPercentage: summary.percentage,
      completedRequiredLessonsCount: summary.completedRequired,
      totalRequiredLessonsCount: summary.totalRequired,
      lastLessonId: params.lessonId,
      lastActivityAt: now,
      courseVersionAtStart: existingCourseSnap.exists
        ? Number(existingCourseSnap.data()?.courseVersionAtStart ?? 1)
        : course.publishedVersionNumber || 1,
      updatedAt: now,
    },
    { merge: true }
  );

  // Append activity event
  await db.collection(COLLECTIONS.courseActivityEvents).add({
    courseId: params.courseId,
    lessonId: params.lessonId,
    studentId: params.studentId,
    eventType:
      params.action === "complete"
        ? "lesson_completed"
        : params.action === "save_playback"
          ? "playback_saved"
          : "lesson_opened",
    metadata: {
      playbackPositionSeconds: params.playbackPositionSeconds ?? null,
      completionMethod: params.completionMethod ?? null,
    },
    createdAt: now,
  });

  if (params.action === "complete" && !isAlreadyCompleted) {
    await writeAuditLog({
      action: "course.lesson_completed",
      actorUid: params.actorUid,
      actorRole: params.actorRole,
      targetCollection: COLLECTIONS.studentLessonProgress,
      targetId: lessonProgId,
      summary: `Completed lesson ${params.lessonId} in course "${course.title.en}"`,
      metadata: {
        courseId: params.courseId,
        lessonId: params.lessonId,
        completionPercentage: summary.percentage,
      },
    });
  }

  if (summary.isCompleted && !wasCompleted) {
    await createInAppNotification({
      recipientUid: params.studentId,
      type: "course.completed",
      title: "Course Completed",
      message: `You have completed all required lessons in "${course.title.en}".`,
      relatedEntityType: "course",
      relatedEntityId: params.courseId,
    }).catch(() => undefined);
  }

  const [finalLesson, finalCourse] = await Promise.all([
    lessonRef.get(),
    courseRef.get(),
  ]);

  return {
    lessonProgress: mapLessonProgress(finalLesson.id, finalLesson.data() ?? {}),
    courseProgress: mapCourseProgress(finalCourse.id, finalCourse.data() ?? {}),
  };
}
