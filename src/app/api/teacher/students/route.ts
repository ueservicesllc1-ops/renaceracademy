import { NextRequest, NextResponse } from "next/server";
import { requireRoles } from "@/lib/auth/server-auth";
import {
  listClassAssignments,
  listClassGroups,
} from "@/lib/db/repositories/classes.repository";
import { getStudentById } from "@/lib/db/repositories/students.repository";
import { listAttendance } from "@/lib/db/repositories/attendance.repository";
import { listPracticeLogs } from "@/lib/db/repositories/academic-operations.repository";
import {
  filterTeacherRoster,
  type TeacherRosterStudentRow,
} from "@/lib/portals/portal-unification";
import { handleApiError } from "@/lib/api/error-response";

/**
 * GET /api/teacher/students
 * Strictly isolated to active classAssignments belonging to the authenticated teacher's classGroups.
 * Never returns unassigned students or any financial/billing data.
 */
export async function GET(request: NextRequest) {
  try {
    const user = await requireRoles(["teacher", "super_admin"]);
    const classes = await listClassGroups(
      user.role === "super_admin" ? undefined : { teacherId: user.uid }
    );
    const classMap = new Map(classes.map((c) => [c.id, c]));

    const assignmentLists = await Promise.all(
      classes.map((c) =>
        listClassAssignments({ classGroupId: c.id, activeOnly: true })
      )
    );
    const activeAssignments = assignmentLists.flat();

    const thirtyDaysAgo = new Date(Date.now() - 30 * 86400 * 1000)
      .toISOString()
      .slice(0, 10);

    const rows: TeacherRosterStudentRow[] = [];
    for (const asgn of activeAssignments) {
      const cls = classMap.get(asgn.classGroupId);
      if (!cls) continue;
      const [student, attendance, practiceLogs] = await Promise.all([
        getStudentById(asgn.studentId),
        listAttendance({ studentId: asgn.studentId, classGroupId: cls.id }),
        listPracticeLogs({ studentId: asgn.studentId, classGroupId: cls.id }),
      ]);
      if (!student) continue;

      const attended = attendance.filter(
        (a) => a.status === "present" || a.status === "late"
      ).length;
      const attendanceRatePercentage =
        attendance.length > 0
          ? Math.round((attended / attendance.length) * 100)
          : null;

      const practiceMinutesLast30Days = practiceLogs
        .filter((l) => l.practiceDate >= thirtyDaysAgo)
        .reduce((sum, l) => sum + l.durationMinutes, 0);

      rows.push({
        studentId: student.id,
        studentCode: student.studentCode,
        fullName: student.fullName,
        programId: cls.programId,
        academicLevelId: cls.academicLevelId,
        classGroupId: cls.id,
        classGroupName: cls.name,
        modality: cls.modality,
        enrollmentStatus: student.enrollmentStatus,
        attendanceRatePercentage,
        practiceMinutesLast30Days,
      });
    }

    const sp = request.nextUrl.searchParams;
    const filtered = filterTeacherRoster(rows, {
      programId: sp.get("programId") || undefined,
      academicLevelId: sp.get("academicLevelId") || undefined,
      classGroupId: sp.get("classGroupId") || undefined,
      enrollmentStatus: sp.get("enrollmentStatus") || undefined,
      search: sp.get("search") || undefined,
    });

    return NextResponse.json({
      items: filtered,
      classes: classes.map((c) => ({
        id: c.id,
        name: c.name,
        code: c.code,
        programId: c.programId,
        academicLevelId: c.academicLevelId,
      })),
    });
  } catch (error) {
    return handleApiError(error, "Failed to load teacher student roster");
  }
}
