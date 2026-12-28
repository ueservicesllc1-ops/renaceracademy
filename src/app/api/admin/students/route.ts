import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth/server-auth";
import {
  createStudentSchema,
  type AcademicLevelId,
  type EnrollmentStatus,
} from "@/lib/db/models";
import type { AccountStatus } from "@/lib/auth/roles";
import {
  createStudentAuthorized,
  listStudents,
} from "@/lib/db/repositories/students.repository";
import { handleApiError } from "@/lib/api/error-response";

export async function GET(request: Request) {
  try {
    await requirePermission("students:read_all");
    const { searchParams } = new URL(request.url);

    const result = await listStudents({
      search: searchParams.get("search") ?? undefined,
      programId: searchParams.get("programId") || undefined,
      levelId: (searchParams.get("levelId") as AcademicLevelId) || undefined,
      enrollmentStatus:
        (searchParams.get("enrollmentStatus") as EnrollmentStatus) || undefined,
      accountStatus:
        (searchParams.get("accountStatus") as AccountStatus) || undefined,
      sortDir: searchParams.get("sortDir") === "asc" ? "asc" : "desc",
      limit: Number(searchParams.get("limit") || "20"),
      startAfterId: searchParams.get("cursor") || undefined,
    });

    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error, "Failed to list students");
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requirePermission("students:write");
    const body = await request.json();
    const parsed = createStudentSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid student registration payload",
          details: parsed.error.flatten().fieldErrors,
          code: "INVALID_INPUT",
        },
        { status: 400 }
      );
    }

    const created = await createStudentAuthorized({
      actorUid: actor.uid,
      actorRole: actor.role,
      ...parsed.data,
    });

    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to create student");
  }
}
