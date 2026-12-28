import { NextResponse } from "next/server";
import { requireRoles } from "@/lib/auth/server-auth";
import {
  listClassAssignments,
  listClassGroups,
} from "@/lib/db/repositories/classes.repository";
import { listSchedules } from "@/lib/db/repositories/schedules.repository";
import { listClassSessions } from "@/lib/db/repositories/sessions.repository";
import { listAttendance } from "@/lib/db/repositories/attendance.repository";
import { handleApiError } from "@/lib/api/error-response";

/**
 * Returns classes, schedules, sessions, and attendance strictly scoped
 * to the authenticated teacher's assigned classes.
 */
export async function GET() {
  try {
    const user = await requireRoles(["teacher", "super_admin"]);
    const teacherFilter = user.role === "super_admin" ? undefined : user.uid;

    const [classes, schedules, sessionsRes, attendance] = await Promise.all([
      listClassGroups({ teacherId: teacherFilter }),
      listSchedules({ teacherId: teacherFilter, status: "active" }),
      listClassSessions({ teacherId: teacherFilter, limit: 50 }),
      listAttendance({ teacherId: teacherFilter }),
    ]);

    const assignmentsByClass: Record<string, number> = {};
    await Promise.all(
      classes.map(async (cls) => {
        const list = await listClassAssignments({
          classGroupId: cls.id,
          activeOnly: true,
        });
        assignmentsByClass[cls.id] = list.length;
      })
    );

    return NextResponse.json({
      classes,
      schedules,
      sessions: sessionsRes.items,
      attendance,
      assignmentsByClass,
    });
  } catch (error) {
    return handleApiError(error, "Failed to load teacher workspace data");
  }
}
