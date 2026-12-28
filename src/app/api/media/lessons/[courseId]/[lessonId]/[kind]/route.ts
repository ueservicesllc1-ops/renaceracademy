import { NextRequest, NextResponse } from "next/server";
import { AuthorizationError, requirePermission } from "@/lib/auth/server-auth";
import {
  getCourseById,
  getCourseLessonById,
  resolveUserAccessMemberships,
} from "@/lib/db/repositories/courses.repository";
import { canUserAccessCourse } from "@/lib/lms/lms-engine";
import {
  checkMediaProxyRateLimit,
  proxyB2ObjectStream,
} from "@/lib/storage/b2-proxy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function handleLessonMediaProxy(
  request: NextRequest,
  context: {
    params: Promise<{ courseId: string; lessonId: string; kind: string }>;
  },
  method: "GET" | "HEAD"
) {
  try {
    const user = await requirePermission("courses:read");

    const rate = checkMediaProxyRateLimit({
      actorUid: user.uid,
      action: "download",
    });
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Media playback rate limit exceeded" },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfterSeconds ?? 10) },
        }
      );
    }

    const { courseId, lessonId, kind } = await context.params;
    if (kind !== "video" && kind !== "audio") {
      return NextResponse.json(
        { error: "Invalid lesson media kind; expected 'video' or 'audio'" },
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

    if (user.role === "student" && lesson.status !== "published") {
      return NextResponse.json(
        { error: "Lesson is not published" },
        { status: 403 }
      );
    }

    const storageKey =
      kind === "video" ? lesson.videoStorageKey : lesson.audioStorageKey;
    if (!storageKey) {
      return NextResponse.json(
        { error: `No private ${kind} asset is configured for this lesson` },
        { status: 404 }
      );
    }

    return proxyB2ObjectStream({
      storageKey,
      method,
      rangeHeader: request.headers.get("range"),
      fileName: `${lesson.title || lesson.id}.${kind === "video" ? "mp4" : "mp3"}`,
      fallbackContentType: kind === "video" ? "video/mp4" : "audio/mpeg",
      disposition: "inline",
      signal: request.signal,
    });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.statusCode }
      );
    }
    return NextResponse.json(
      { error: "Failed to stream lesson media" },
      { status: 500 }
    );
  }
}

export async function GET(
  request: NextRequest,
  context: {
    params: Promise<{ courseId: string; lessonId: string; kind: string }>;
  }
) {
  return handleLessonMediaProxy(request, context, "GET");
}

export async function HEAD(
  request: NextRequest,
  context: {
    params: Promise<{ courseId: string; lessonId: string; kind: string }>;
  }
) {
  return handleLessonMediaProxy(request, context, "HEAD");
}
