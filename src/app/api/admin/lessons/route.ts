import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth/server-auth";
import type { AcademicLevelId } from "@/lib/db/models";
import { createLessonSchema } from "@/lib/db/academic-models";
import {
  createLessonAuthorized,
  listLessons,
} from "@/lib/db/repositories/lessons.repository";
import { handleApiError } from "@/lib/api/error-response";

export async function GET(request: Request) {
  try {
    await requirePermission("lessons:read");
    const { searchParams } = new URL(request.url);
    const result = await listLessons({
      programId: searchParams.get("programId") || undefined,
      academicLevelId:
        (searchParams.get("academicLevelId") as AcademicLevelId) || undefined,
      subjectId: searchParams.get("subjectId") || undefined,
      status:
        (searchParams.get("status") as "draft" | "published" | "archived") ||
        undefined,
      search: searchParams.get("search") ?? undefined,
      limit: Number(searchParams.get("limit") || "20"),
      startAfterId: searchParams.get("cursor") || undefined,
    });
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error, "Failed to list lessons");
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requirePermission("lessons:write");
    const body = await request.json();
    const parsed = createLessonSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid lesson payload",
          details: parsed.error.flatten().fieldErrors,
          code: "INVALID_INPUT",
        },
        { status: 400 }
      );
    }

    const lesson = await createLessonAuthorized({
      actorUid: actor.uid,
      actorRole: actor.role,
      lesson: parsed.data,
    });
    return NextResponse.json({ lesson }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to create lesson");
  }
}
