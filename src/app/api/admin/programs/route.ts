import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth/server-auth";
import {
  createProgramSchema,
  type DepartmentId,
  type ProgramStatus,
} from "@/lib/db/models";
import {
  createProgramAuthorized,
  listPrograms,
} from "@/lib/db/repositories/catalog.repository";
import { handleApiError } from "@/lib/api/error-response";

export async function GET(request: Request) {
  try {
    await requirePermission("programs:read");
    const { searchParams } = new URL(request.url);
    const items = await listPrograms({
      search: searchParams.get("search") ?? undefined,
      status: (searchParams.get("status") as ProgramStatus) || undefined,
      departmentId:
        (searchParams.get("departmentId") as DepartmentId) || undefined,
    });
    return NextResponse.json({ items });
  } catch (error) {
    return handleApiError(error, "Failed to list programs");
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requirePermission("programs:write");
    const body = await request.json();
    const parsed = createProgramSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid academic program payload",
          details: parsed.error.flatten().fieldErrors,
          code: "INVALID_INPUT",
        },
        { status: 400 }
      );
    }

    const program = await createProgramAuthorized({
      actorUid: actor.uid,
      actorRole: actor.role,
      ...parsed.data,
    });

    return NextResponse.json({ program }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to create program");
  }
}
