import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth/server-auth";
import { hasPermission } from "@/lib/auth/permissions";
import { updateStudentSchema } from "@/lib/db/models";
import {
  getStudentById,
  updateStudentAuthorized,
} from "@/lib/db/repositories/students.repository";
import { listEnrollmentsByStudent } from "@/lib/db/repositories/enrollments.repository";
import { listAuditLogs } from "@/lib/db/repositories/audit-logs.repository";
import { handleApiError } from "@/lib/api/error-response";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requirePermission("students:read_all");
    const { id } = await context.params;
    const student = await getStudentById(id);

    if (!student) {
      return NextResponse.json(
        { error: "Student not found", code: "STUDENT_NOT_FOUND" },
        { status: 404 }
      );
    }

    const enrollments = await listEnrollmentsByStudent(id);
    const canViewAudit = hasPermission(actor.role, "audit_logs:read");
    const recentLogs = canViewAudit
      ? (await listAuditLogs({ limit: 30 })).filter(
          (log) => log.targetId === id || log.metadata?.studentId === id
        )
      : [];

    return NextResponse.json({
      student,
      enrollments,
      auditLogs: recentLogs,
      canViewAudit,
    });
  } catch (error) {
    return handleApiError(error, "Failed to load student profile");
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requirePermission("students:write");
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateStudentSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid student update payload",
          details: parsed.error.flatten().fieldErrors,
          code: "INVALID_INPUT",
        },
        { status: 400 }
      );
    }

    const updated = await updateStudentAuthorized({
      actorUid: actor.uid,
      actorRole: actor.role,
      studentId: id,
      updates: parsed.data,
    });

    return NextResponse.json({ student: updated });
  } catch (error) {
    return handleApiError(error, "Failed to update student");
  }
}
