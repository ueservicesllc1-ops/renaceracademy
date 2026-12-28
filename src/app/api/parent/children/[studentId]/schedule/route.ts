import { NextRequest, NextResponse } from "next/server";
import { AuthorizationError, requireAuth } from "@/lib/auth/server-auth";
import { isVerifiedGuardianForStudent } from "@/lib/db/repositories/admissions-lifecycle.repository";
import { listClassAssignments } from "@/lib/db/repositories/classes.repository";
import { listSchedules } from "@/lib/db/repositories/schedules.repository";
import { listClassSessions } from "@/lib/db/repositories/sessions.repository";
import {
  listCalendarEvents,
  listMakeupRequests,
} from "@/lib/db/repositories/academic-operations.repository";
import { getInstitutionalSettings } from "@/lib/db/repositories/settings.repository";
import { sanitizeSessionForFamilyOrStudent } from "@/lib/portals/portal-unification";
import { handleApiError } from "@/lib/api/error-response";

/**
 * GET /api/parent/children/[studentId]/schedule
 * Strictly verified guardian access; returns regular schedules, real classSessions
 * (with substitute coverage, cancelled/rescheduled/makeup states), and institutional blackout dates.
 */
export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ studentId: string }> }
) {
  try {
    const user = await requireAuth();
    if (user.role !== "parent") {
      throw new AuthorizationError("Parent/guardian role required", 403);
    }

    const { studentId } = await context.params;
    const verified = await isVerifiedGuardianForStudent(user.uid, studentId);
    if (!verified) {
      throw new AuthorizationError(
        "Access denied: verified guardian relationship required",
        403
      );
    }

    const [settings, assignments, calendarEvents, makeupRequests] =
      await Promise.all([
        getInstitutionalSettings(),
        listClassAssignments({ studentId, activeOnly: true }),
        listCalendarEvents({ activeOnly: true }),
        listMakeupRequests({ studentId }),
      ]);

    const timeZone = settings.timeZone || "America/New_York";
    const classIds = assignments.map((a) => a.classGroupId);

    const [scheduleGroups, sessionGroups] = await Promise.all([
      Promise.all(
        classIds.map((cid) =>
          listSchedules({ classGroupId: cid, status: "active" })
        )
      ),
      Promise.all(
        classIds.map((cid) => listClassSessions({ classGroupId: cid, limit: 40 }))
      ),
    ]);

    const schedules = scheduleGroups.flat();
    const sessions = sessionGroups
      .flatMap((g) => g.items)
      .map((s) => sanitizeSessionForFamilyOrStudent(s, timeZone))
      .sort(
        (a, b) =>
          a.scheduledDate.localeCompare(b.scheduledDate) ||
          a.startTime.localeCompare(b.startTime)
      );

    const todayIso = new Date().toISOString().slice(0, 10);
    const blackouts = calendarEvents
      .filter((e) => e.blocksRegularClasses && e.endDate >= todayIso)
      .map((e) => ({
        id: e.id,
        title: e.title,
        eventType: e.eventType,
        startDate: e.startDate,
        endDate: e.endDate,
      }));

    return NextResponse.json({
      timeZone,
      schedules,
      sessions,
      makeupRequests,
      blackouts,
    });
  } catch (error) {
    return handleApiError(error, "Failed to load child schedule");
  }
}
