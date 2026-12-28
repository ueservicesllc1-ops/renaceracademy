import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth/server-auth";
import { updateClassGroupSchema } from "@/lib/db/operations-models";
import {
  getClassGroupById,
  listClassAssignments,
  updateClassGroupAuthorized,
} from "@/lib/db/repositories/classes.repository";
import { listSchedules } from "@/lib/db/repositories/schedules.repository";
import { listClassSessions } from "@/lib/db/repositories/sessions.repository";
import { handleApiError } from "@/lib/api/error-response";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requirePermission("classes:read");
    const { id } = await context.params;
    const classGroup = await getClassGroupById(id);
    if (!classGroup) {
      return NextResponse.json(
        { error: "Class group not found", code: "CLASS_NOT_FOUND" },
        { status: 404 }
      );
    }

    const [assignments, allSchedules, sessionsRes] = await Promise.all([
      listClassAssignments({ classGroupId: id }),
      listSchedules(),
      listClassSessions({ classGroupId: id, limit: 30 }),
    ]);

    const schedules = allSchedules.filter((s) => s.classGroupId === id);

    return NextResponse.json({
      classGroup,
      assignments,
      schedules,
      sessions: sessionsRes.items,
    });
  } catch (error) {
    return handleApiError(error, "Failed to load class group");
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requirePermission("classes:write");
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateClassGroupSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid class group update payload",
          details: parsed.error.flatten().fieldErrors,
          code: "INVALID_INPUT",
        },
        { status: 400 }
      );
    }

    const classGroup = await updateClassGroupAuthorized({
      actorUid: actor.uid,
      actorRole: actor.role,
      classGroupId: id,
      updates: parsed.data,
    });
    return NextResponse.json({ classGroup });
  } catch (error) {
    return handleApiError(error, "Failed to update class group");
  }
}
