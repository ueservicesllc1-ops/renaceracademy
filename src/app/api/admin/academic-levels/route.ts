import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth/server-auth";
import {
  OFFICIAL_ACADEMIC_LEVEL_IDS,
  updateAcademicLevelSchema,
  type AcademicLevelId,
} from "@/lib/db/models";
import {
  listAcademicLevels,
  updateAcademicLevelAuthorized,
} from "@/lib/db/repositories/catalog.repository";
import { handleApiError } from "@/lib/api/error-response";

export async function GET() {
  try {
    await requirePermission("academic_levels:read");
    const items = await listAcademicLevels();
    return NextResponse.json({ items });
  } catch (error) {
    return handleApiError(error, "Failed to list academic levels");
  }
}

export async function PATCH(request: Request) {
  try {
    const actor = await requirePermission("academic_levels:write");
    const body = await request.json();
    const levelId = String(body?.levelId ?? "") as AcademicLevelId;

    if (!OFFICIAL_ACADEMIC_LEVEL_IDS.includes(levelId)) {
      return NextResponse.json(
        { error: "Invalid academic level identifier", code: "INVALID_LEVEL" },
        { status: 400 }
      );
    }

    const parsed = updateAcademicLevelSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid academic level update payload",
          details: parsed.error.flatten().fieldErrors,
          code: "INVALID_INPUT",
        },
        { status: 400 }
      );
    }

    const level = await updateAcademicLevelAuthorized({
      actorUid: actor.uid,
      actorRole: actor.role,
      levelId,
      updates: parsed.data,
    });

    return NextResponse.json({ level });
  } catch (error) {
    return handleApiError(error, "Failed to update academic level");
  }
}
