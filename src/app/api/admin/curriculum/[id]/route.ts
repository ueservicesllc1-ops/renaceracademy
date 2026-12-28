import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth/server-auth";
import {
  publishCurriculumSchema,
  updateCurriculumSchema,
} from "@/lib/db/academic-models";
import {
  getCurriculumById,
  listCurriculumVersions,
  publishOrArchiveCurriculumAuthorized,
  updateCurriculumAuthorized,
} from "@/lib/db/repositories/curriculum.repository";
import { handleApiError } from "@/lib/api/error-response";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requirePermission("curriculum:read");
    const { id } = await context.params;
    const curriculum = await getCurriculumById(id);
    if (!curriculum) {
      return NextResponse.json(
        { error: "Curriculum not found", code: "CURRICULUM_NOT_FOUND" },
        { status: 404 }
      );
    }
    const versions = await listCurriculumVersions(id);
    return NextResponse.json({ curriculum, versions });
  } catch (error) {
    return handleApiError(error, "Failed to load curriculum");
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requirePermission("curriculum:write");
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateCurriculumSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid curriculum update payload",
          details: parsed.error.flatten().fieldErrors,
          code: "INVALID_INPUT",
        },
        { status: 400 }
      );
    }

    const curriculum = await updateCurriculumAuthorized({
      actorUid: actor.uid,
      actorRole: actor.role,
      curriculumId: id,
      updates: parsed.data,
    });
    return NextResponse.json({ curriculum });
  } catch (error) {
    return handleApiError(error, "Failed to update curriculum");
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requirePermission("curriculum:publish");
    const { id } = await context.params;
    const body = await request.json();
    const parsed = publishCurriculumSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid curriculum publication payload",
          details: parsed.error.flatten().fieldErrors,
          code: "INVALID_INPUT",
        },
        { status: 400 }
      );
    }

    const result = await publishOrArchiveCurriculumAuthorized({
      actorUid: actor.uid,
      actorRole: actor.role,
      curriculumId: id,
      action: parsed.data.action,
      changeSummary: parsed.data.changeSummary,
    });
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error, "Failed to publish/archive curriculum");
  }
}
