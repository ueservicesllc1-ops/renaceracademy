import { NextResponse } from "next/server";
import { requireRoles } from "@/lib/auth/server-auth";
import {
  getClassGroupById,
  listClassAssignments,
} from "@/lib/db/repositories/classes.repository";
import { listSchedules } from "@/lib/db/repositories/schedules.repository";
import { listClassSessions } from "@/lib/db/repositories/sessions.repository";
import { getStudentAttendanceWithSummary } from "@/lib/db/repositories/attendance.repository";
import { handleApiError } from "@/lib/api/error-response";

/**
 * Returns classes, schedules, upcoming sessions, and attendance summary
 * strictly for the authenticated student.
 */
export async function GET() {
  try {
    const user = await requireRoles(["student", "super_admin"]);
    const assignments = await listClassAssignments({
      studentId: user.uid,
      activeOnly: true,
    });
    const classIds = assignments.map((a) => a.classGroupId);

    const [classesRaw, allSchedules, attendanceData] = await Promise.all([
      Promise.all(classIds.map((cid) => getClassGroupById(cid))),
      listSchedules({ status: "active" }),
      getStudentAttendanceWithSummary(user.uid),
    ]);

    const classes = classesRaw.filter(Boolean);
    const schedules = allSchedules.filter((s) =>
      classIds.includes(s.classGroupId)
    );

    const sessionsArrays = await Promise.all(
      classIds.map((cid) => listClassSessions({ classGroupId: cid, limit: 15 }))
    );
    const sessions = sessionsArrays
      .flatMap((res) => res.items)
      .sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate));

    return NextResponse.json({
      classes,
      schedules,
      sessions,
      attendance: attendanceData.records,
      attendanceSummary: attendanceData.summary,
    });
  } catch (error) {
    return handleApiError(error, "Failed to load student operations");
  }
}
