import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth/server-auth";
import {
  createClassGroupSchema,
  type ClassGroupStatus,
} from "@/lib/db/operations-models";
import {
  createClassGroupAuthorized,
  listClassGroups,
} from "@/lib/db/repositories/classes.repository";
import { handleApiError } from "@/lib/api/error-response";

export async function GET(request: Request) {
  try {
    await requirePermission("classes:read");
    const { searchParams } = new URL(request.url);
    const items = await listClassGroups({
      programId: searchParams.get("programId") || undefined,
      teacherId: searchParams.get("teacherId") || undefined,
      academicPeriodId: searchParams.get("academicPeriodId") || undefined,
      status: (searchParams.get("status") as ClassGroupStatus) || undefined,
      search: searchParams.get("search") ?? undefined,
    });
    return NextResponse.json({ items });
  } catch (error) {
    return handleApiError(error, "Failed to list class groups");
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requirePermission("classes:write");
    const body = await request.json();
    const parsed = createClassGroupSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid class group payload",
          details: parsed.error.flatten().fieldErrors,
          code: "INVALID_INPUT",
        },
        { status: 400 }
      );
    }

    const classGroup = await createClassGroupAuthorized({
      actorUid: actor.uid,
      actorRole: actor.role,
      ...parsed.data,
    });
    return NextResponse.json({ classGroup }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to create class group");
  }
}
