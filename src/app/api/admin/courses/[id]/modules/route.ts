import { NextRequest, NextResponse } from "next/server";
import { AuthorizationError, requirePermission } from "@/lib/auth/server-auth";
import {
  createCourseLessonSchema,
  createCourseModuleSchema,
} from "@/lib/db/lms-models";
import {
  createCourseLesson,
  createCourseModule,
  listCourseLessons,
  listCourseModules,
} from "@/lib/db/repositories/courses.repository";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requirePermission("courses:read");
    const { id } = await context.params;
    const [modules, lessons] = await Promise.all([
      listCourseModules(id),
      listCourseLessons(id),
    ]);
    return NextResponse.json({ modules, lessons });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json({ error: "Failed to load course modules" }, { status: 500 });
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requirePermission("courses:write");
    const { id } = await context.params;
    const body = (await request.json()) as Record<string, unknown>;
    const entity = body.entity === "lesson" ? "lesson" : "module";

    if (entity === "lesson") {
      const parsed = createCourseLessonSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message ?? "Invalid course lesson" },
          { status: 400 }
        );
      }
      const d = parsed.data;
      const lesson = await createCourseLesson({
        courseId: id,
        actorUid: user.uid,
        actorRole: user.role,
        input: {
          moduleId: d.moduleId,
          academicLessonId: d.academicLessonId ?? null,
          title: d.title,
          description: d.description,
          lessonType: d.lessonType,
          videoStorageKey: d.videoStorageKey ?? null,
          audioStorageKey: d.audioStorageKey ?? null,
          pdfResourceId: d.pdfResourceId ?? null,
          resourceIds: d.resourceIds,
          linkedAssessmentId: d.linkedAssessmentId ?? null,
          textContent: d.textContent,
          practicalExercises: d.practicalExercises,
          learningObjectives: d.learningObjectives,
          estimatedDurationMinutes: d.estimatedDurationMinutes,
          requiredForCompletion: d.requiredForCompletion,
          order: d.order,
          status: d.status,
        },
      });
      return NextResponse.json({ lesson }, { status: 201 });
    }

    const parsed = createCourseModuleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid course module" },
        { status: 400 }
      );
    }

    const mod = await createCourseModule({
      courseId: id,
      actorUid: user.uid,
      actorRole: user.role,
      input: parsed.data,
    });

    return NextResponse.json({ module: mod }, { status: 201 });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to save module or lesson" },
      { status: 400 }
    );
  }
}
