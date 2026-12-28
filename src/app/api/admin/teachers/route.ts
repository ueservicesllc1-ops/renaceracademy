import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth/server-auth";
import { createTeacherSchema } from "@/lib/db/models";
import type { AccountStatus } from "@/lib/auth/roles";
import {
  createTeacherAuthorized,
  listTeachers,
} from "@/lib/db/repositories/teachers.repository";
import { handleApiError } from "@/lib/api/error-response";

export async function GET(request: Request) {
  try {
    await requirePermission("teachers:read");
    const { searchParams } = new URL(request.url);

    const result = await listTeachers({
      search: searchParams.get("search") ?? undefined,
      programId: searchParams.get("programId") || undefined,
      employmentStatus:
        (searchParams.get("employmentStatus") as
          | "pending"
          | "active"
          | "inactive") || undefined,
      accountStatus:
        (searchParams.get("accountStatus") as AccountStatus) || undefined,
      limit: Number(searchParams.get("limit") || "20"),
      startAfterId: searchParams.get("cursor") || undefined,
    });

    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error, "Failed to list teachers");
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requirePermission("teachers:write");
    const body = await request.json();
    const parsed = createTeacherSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid teacher registration payload",
          details: parsed.error.flatten().fieldErrors,
          code: "INVALID_INPUT",
        },
        { status: 400 }
      );
    }

    const created = await createTeacherAuthorized({
      actorUid: actor.uid,
      actorRole: actor.role,
      ...parsed.data,
    });

    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to create teacher");
  }
}
