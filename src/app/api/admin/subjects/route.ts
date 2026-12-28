import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth/server-auth";
import type { AcademicLevelId } from "@/lib/db/models";
import { createSubjectSchema } from "@/lib/db/academic-models";
import {
  createSubjectAuthorized,
  listSubjects,
} from "@/lib/db/repositories/subjects.repository";
import { handleApiError } from "@/lib/api/error-response";

export async function GET(request: Request) {
  try {
    await requirePermission("subjects:read");
    const { searchParams } = new URL(request.url);
    const items = await listSubjects({
      programId: searchParams.get("programId") || undefined,
      academicLevelId:
        (searchParams.get("academicLevelId") as AcademicLevelId) || undefined,
      status:
        (searchParams.get("status") as "active" | "inactive") || undefined,
      search: searchParams.get("search") ?? undefined,
    });
    return NextResponse.json({ items });
  } catch (error) {
    return handleApiError(error, "Failed to list subjects");
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requirePermission("subjects:write");
    const body = await request.json();
    const parsed = createSubjectSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid subject payload",
          details: parsed.error.flatten().fieldErrors,
          code: "INVALID_INPUT",
        },
        { status: 400 }
      );
    }

    const subject = await createSubjectAuthorized({
      actorUid: actor.uid,
      actorRole: actor.role,
      ...parsed.data,
    });
    return NextResponse.json({ subject }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to create subject");
  }
}
