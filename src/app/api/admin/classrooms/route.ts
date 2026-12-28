import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth/server-auth";
import {
  createClassroomSchema,
  updateClassroomSchema,
} from "@/lib/db/operations-models";
import {
  createClassroomAuthorized,
  listClassrooms,
  updateClassroomAuthorized,
} from "@/lib/db/repositories/schedules.repository";
import { handleApiError } from "@/lib/api/error-response";

export async function GET() {
  try {
    await requirePermission("classrooms:read");
    const items = await listClassrooms();
    return NextResponse.json({ items });
  } catch (error) {
    return handleApiError(error, "Failed to list classrooms");
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requirePermission("classrooms:write");
    const body = await request.json();
    const parsed = createClassroomSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid classroom payload",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const classroom = await createClassroomAuthorized({
      actorUid: actor.uid,
      actorRole: actor.role,
      ...parsed.data,
    });
    return NextResponse.json({ classroom }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to create classroom");
  }
}

export async function PATCH(request: Request) {
  try {
    const actor = await requirePermission("classrooms:write");
    const body = await request.json();
    const classroomId = String(body?.classroomId ?? "");
    if (!classroomId) {
      return NextResponse.json(
        { error: "classroomId is required" },
        { status: 400 }
      );
    }
    const parsed = updateClassroomSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid classroom update payload" },
        { status: 400 }
      );
    }

    const classroom = await updateClassroomAuthorized({
      actorUid: actor.uid,
      actorRole: actor.role,
      classroomId,
      updates: parsed.data,
    });
    return NextResponse.json({ classroom });
  } catch (error) {
    return handleApiError(error, "Failed to update classroom");
  }
}
