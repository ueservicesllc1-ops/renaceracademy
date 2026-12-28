import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth/server-auth";
import { updateLessonSchema } from "@/lib/db/academic-models";
import {
  getLessonById,
  updateLessonAuthorized,
} from "@/lib/db/repositories/lessons.repository";
import { handleApiError } from "@/lib/api/error-response";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requirePermission("lessons:read");
    const { id } = await context.params;
    const lesson = await getLessonById(id);
    if (!lesson) {
      return NextResponse.json(
        { error: "Lesson not found", code: "LESSON_NOT_FOUND" },
        { status: 404 }
      );
    }
    return NextResponse.json({ lesson });
  } catch (error) {
    return handleApiError(error, "Failed to load lesson");
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requirePermission("lessons:write");
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateLessonSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid lesson update payload",
          details: parsed.error.flatten().fieldErrors,
          code: "INVALID_INPUT",
        },
        { status: 400 }
      );
    }

    const lesson = await updateLessonAuthorized({
      actorUid: actor.uid,
      actorRole: actor.role,
      lessonId: id,
      updates: parsed.data,
    });
    return NextResponse.json({ lesson });
  } catch (error) {
    return handleApiError(error, "Failed to update lesson");
  }
}
