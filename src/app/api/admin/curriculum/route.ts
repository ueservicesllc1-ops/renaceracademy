import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth/server-auth";
import type { AcademicLevelId } from "@/lib/db/models";
import {
  createCurriculumSchema,
  type CurriculumStatus,
} from "@/lib/db/academic-models";
import {
  createCurriculumAuthorized,
  listCurricula,
} from "@/lib/db/repositories/curriculum.repository";
import { handleApiError } from "@/lib/api/error-response";

export async function GET(request: Request) {
  try {
    await requirePermission("curriculum:read");
    const { searchParams } = new URL(request.url);
    const items = await listCurricula({
      programId: searchParams.get("programId") || undefined,
      academicLevelId:
        (searchParams.get("academicLevelId") as AcademicLevelId) || undefined,
      status: (searchParams.get("status") as CurriculumStatus) || undefined,
      search: searchParams.get("search") ?? undefined,
    });
    return NextResponse.json({ items });
  } catch (error) {
    return handleApiError(error, "Failed to list curricula");
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requirePermission("curriculum:write");
    const body = await request.json();
    const parsed = createCurriculumSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid curriculum payload",
          details: parsed.error.flatten().fieldErrors,
          code: "INVALID_INPUT",
        },
        { status: 400 }
      );
    }

    const curriculum = await createCurriculumAuthorized({
      actorUid: actor.uid,
      actorRole: actor.role,
      ...parsed.data,
    });
    return NextResponse.json({ curriculum }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to create curriculum");
  }
}
