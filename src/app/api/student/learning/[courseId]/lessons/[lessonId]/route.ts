import { NextRequest, NextResponse } from "next/server";
import { AuthorizationError, requirePermission } from "@/lib/auth/server-auth";
import { updateLessonProgressSchema } from "@/lib/db/lms-models";
import {
  getCourseById,
  getCourseLessonById,
  listCourseLessons,
  listCourseModules,
  resolveUserAccessMemberships,
} from "@/lib/db/repositories/courses.repository";
import {
  listStudentLessonProgress,
  recordLessonActivity,
} from "@/lib/db/repositories/lms-progress.repository";
import {
  getAssessmentById,
  listAssessmentResults,
  listSubmissions,
} from "@/lib/db/repositories/assessments.repository";
import { canUserAccessCourse, sortModulesAndLessons } from "@/lib/lms/lms-engine";
import { sanitizeResultForStudentOrParent } from "@/lib/assessments/grading-engine";
import { getServerStorageEnv } from "@/lib/env";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ courseId: string; lessonId: string }> }
) {
  try {
    const user = await requirePermission("courses:read");
    const { courseId, lessonId } = await context.params;
    const [course, lesson, memberships] = await Promise.all([
      getCourseById(courseId),
      getCourseLessonById(lessonId),
      resolveUserAccessMemberships(user),
    ]);

    if (!course || !lesson || lesson.courseId !== courseId) {
      return NextResponse.json({ error: "Lesson not found" }, { status: 404 });
    }

    const access = canUserAccessCourse({ user, course, ...memberships });
    if (!access.allowed) {
      return NextResponse.json({ error: access.reason }, { status: 403 });
    }

    if (user.role === "student" && lesson.status !== "published") {
      return NextResponse.json({ error: "Lesson is not published" }, { status: 403 });
    }

    const [modules, allLessons, lessonProgressList] = await Promise.all([
      listCourseModules(courseId),
      listCourseLessons(courseId),
      listStudentLessonProgress({ courseId, studentId: user.uid }),
    ]);

    const visibleLessons =
      user.role === "student"
        ? allLessons.filter((l) => l.status === "published")
        : allLessons;

    const structured = sortModulesAndLessons(modules, visibleLessons);
    const flatOrdered = structured.flatMap((m) => m.lessons);
    const currentIndex = flatOrdered.findIndex((l) => l.id === lessonId);
    const prevLessonId = currentIndex > 0 ? flatOrdered[currentIndex - 1].id : null;
    const nextLessonId =
      currentIndex >= 0 && currentIndex < flatOrdered.length - 1
        ? flatOrdered[currentIndex + 1].id
        : null;

    // Deliver private B2 lesson media exclusively through same-origin authenticated Railway proxy
    const storageConfigured = getServerStorageEnv().configured;
    const videoDelivery = lesson.videoStorageKey
      ? {
          configured: storageConfigured,
          url: storageConfigured
            ? `/api/media/lessons/${encodeURIComponent(courseId)}/${encodeURIComponent(lessonId)}/video`
            : null,
          expiresInSeconds: 0,
        }
      : { configured: false, url: null, expiresInSeconds: 0 };

    const audioDelivery = lesson.audioStorageKey
      ? {
          configured: storageConfigured,
          url: storageConfigured
            ? `/api/media/lessons/${encodeURIComponent(courseId)}/${encodeURIComponent(lessonId)}/audio`
            : null,
          expiresInSeconds: 0,
        }
      : { configured: false, url: null, expiresInSeconds: 0 };

    // Optional Phase 07 assessment integration
    let linkedAssessment = null;
    let studentSubmission = null;
    let publishedResult = null;
    if (lesson.linkedAssessmentId) {
      const [assmt, subs, results] = await Promise.all([
        getAssessmentById(lesson.linkedAssessmentId),
        listSubmissions({
          assessmentId: lesson.linkedAssessmentId,
          studentId: user.uid,
        }),
        listAssessmentResults({
          assessmentId: lesson.linkedAssessmentId,
          studentId: user.uid,
          status: "published",
        }),
      ]);
      linkedAssessment = assmt;
      studentSubmission = subs[0] ?? null;
      publishedResult = results[0]
        ? sanitizeResultForStudentOrParent(results[0])
        : null;
    }

    const currentProgress =
      lessonProgressList.find((p) => p.lessonId === lessonId) ?? null;

    // Strip raw B2 keys from client response
    const {
      videoStorageKey: _vk,
      audioStorageKey: _ak,
      ...safeLesson
    } = lesson;
    void _vk;
    void _ak;

    return NextResponse.json({
      course,
      lesson: safeLesson,
      media: {
        video: {
          hasMedia: Boolean(lesson.videoStorageKey),
          configured: videoDelivery.configured,
          signedUrl: videoDelivery.url,
          expiresInSeconds: videoDelivery.expiresInSeconds,
        },
        audio: {
          hasMedia: Boolean(lesson.audioStorageKey),
          configured: audioDelivery.configured,
          signedUrl: audioDelivery.url,
          expiresInSeconds: audioDelivery.expiresInSeconds,
        },
      },
      navigation: { prevLessonId, nextLessonId },
      progress: currentProgress,
      linkedAssessment,
      studentSubmission,
      publishedResult,
    });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json({ error: "Failed to load lesson player" }, { status: 500 });
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ courseId: string; lessonId: string }> }
) {
  try {
    const user = await requirePermission("course_progress:write");
    const { courseId, lessonId } = await context.params;
    const parsed = updateLessonProgressSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid progress payload" },
        { status: 400 }
      );
    }

    const [course, lesson, memberships] = await Promise.all([
      getCourseById(courseId),
      getCourseLessonById(lessonId),
      resolveUserAccessMemberships(user),
    ]);

    if (!course || !lesson || lesson.courseId !== courseId) {
      return NextResponse.json({ error: "Lesson not found" }, { status: 404 });
    }

    const access = canUserAccessCourse({ user, course, ...memberships });
    if (!access.allowed) {
      return NextResponse.json({ error: access.reason }, { status: 403 });
    }

    const result = await recordLessonActivity({
      courseId,
      moduleId: lesson.moduleId,
      lessonId,
      studentId: user.uid,
      actorUid: user.uid,
      actorRole: user.role,
      action: parsed.data.action,
      playbackPositionSeconds: parsed.data.playbackPositionSeconds,
      completionMethod: parsed.data.completionMethod,
    });

    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to update lesson progress" },
      { status: 400 }
    );
  }
}
