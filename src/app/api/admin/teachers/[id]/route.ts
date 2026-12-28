import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth/server-auth";
import { hasPermission } from "@/lib/auth/permissions";
import { updateTeacherSchema } from "@/lib/db/models";
import {
  getTeacherById,
  updateTeacherAuthorized,
} from "@/lib/db/repositories/teachers.repository";
import { listAuditLogs } from "@/lib/db/repositories/audit-logs.repository";
import { handleApiError } from "@/lib/api/error-response";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requirePermission("teachers:read");
    const { id } = await context.params;
    const teacher = await getTeacherById(id);

    if (!teacher) {
      return NextResponse.json(
        { error: "Teacher not found", code: "TEACHER_NOT_FOUND" },
        { status: 404 }
      );
    }

    const canViewAudit = hasPermission(actor.role, "audit_logs:read");
    const auditLogs = canViewAudit
      ? (await listAuditLogs({ limit: 30 })).filter((l) => l.targetId === id)
      : [];

    return NextResponse.json({ teacher, auditLogs, canViewAudit });
  } catch (error) {
    return handleApiError(error, "Failed to load teacher profile");
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requirePermission("teachers:write");
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateTeacherSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid teacher update payload",
          details: parsed.error.flatten().fieldErrors,
          code: "INVALID_INPUT",
        },
        { status: 400 }
      );
    }

    const updated = await updateTeacherAuthorized({
      actorUid: actor.uid,
      actorRole: actor.role,
      teacherId: id,
      updates: parsed.data,
    });

    return NextResponse.json({ teacher: updated });
  } catch (error) {
    return handleApiError(error, "Failed to update teacher");
  }
}
