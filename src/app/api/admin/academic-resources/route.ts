import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth/server-auth";
import type { AcademicLevelId } from "@/lib/db/models";
import {
  createAcademicResourceSchema,
  type ResourceType,
  type ResourceVisibility,
} from "@/lib/db/academic-models";
import {
  createAcademicResourceAuthorized,
  listAcademicResources,
} from "@/lib/db/repositories/resources.repository";
import { getServerStorageEnv } from "@/lib/env";
import { handleApiError } from "@/lib/api/error-response";

export async function GET(request: Request) {
  try {
    await requirePermission("academic_resources:read");
    const { searchParams } = new URL(request.url);
    const items = await listAcademicResources({
      programId: searchParams.get("programId") || undefined,
      academicLevelId:
        (searchParams.get("academicLevelId") as AcademicLevelId) || undefined,
      resourceType:
        (searchParams.get("resourceType") as ResourceType) || undefined,
      visibility:
        (searchParams.get("visibility") as ResourceVisibility) || undefined,
      search: searchParams.get("search") ?? undefined,
    });
    const storageConfigured = getServerStorageEnv().configured;
    return NextResponse.json({ items, storageConfigured });
  } catch (error) {
    return handleApiError(error, "Failed to list academic resources");
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requirePermission("academic_resources:write");
    const body = await request.json();
    const parsed = createAcademicResourceSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid academic resource payload",
          details: parsed.error.flatten().fieldErrors,
          code: "INVALID_INPUT",
        },
        { status: 400 }
      );
    }

    const resource = await createAcademicResourceAuthorized({
      actorUid: actor.uid,
      actorRole: actor.role,
      ...parsed.data,
    });
    return NextResponse.json({ resource }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to create academic resource");
  }
}
