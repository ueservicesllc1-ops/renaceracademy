import Link from "next/link";
import { requireRoles } from "@/lib/auth/server-auth";
import {
  getClassGroupById,
  listClassAssignments,
} from "@/lib/db/repositories/classes.repository";
import { listClassSessions } from "@/lib/db/repositories/sessions.repository";
import { getStudentAttendanceWithSummary } from "@/lib/db/repositories/attendance.repository";
import { listStudentCourseProgress } from "@/lib/db/repositories/lms-progress.repository";
import {
  Badge,
  Card,
  CardHeader,
  CardTitle,
  EmptyState,
  StatCard,
} from "@/components/ui";

export default async function StudentOverviewPage() {
  const user = await requireRoles(["student", "super_admin"]);
  const todayIso = new Date().toISOString().slice(0, 10);

  const assignments = await listClassAssignments({
    studentId: user.uid,
    activeOnly: true,
  }).catch(() => []);

  const classIds = assignments.map((a) => a.classGroupId);
  const [classesRaw, attendanceData, sessionsArrays, courseProgress] =
    await Promise.all([
      Promise.all(classIds.map((id) => getClassGroupById(id).catch(() => null))),
      getStudentAttendanceWithSummary(user.uid).catch(() => ({
        records: [],
        summary: {
          totalEligibleRecorded: 0,
          present: 0,
          late: 0,
          excused: 0,
          absent: 0,
          attendancePercentage: null,
        },
      })),
      Promise.all(
        classIds.map((cid) =>
          listClassSessions({ classGroupId: cid, limit: 10 }).catch(() => ({
            items: [],
            nextCursor: null,
          }))
        )
      ),
      listStudentCourseProgress({ studentId: user.uid }).catch(() => []),
    ]);

  const classes = classesRaw.filter(Boolean);
  const upcoming = sessionsArrays
    .flatMap((r) => r.items)
    .filter((s) => s.scheduledDate >= todayIso && s.status === "scheduled")
    .sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate));
  const nextSession = upcoming[0] ?? null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-eyebrow text-gold mb-1">Student Portal</p>
          <h1 className="font-display text-3xl font-medium text-charcoal">
            Welcome, {user.fullName}
          </h1>
          <p className="mt-1 text-sm text-neutral-gray">
            Your active classes, next scheduled session, and verified attendance.
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href="/student/learning"
            className="inline-flex h-10 items-center justify-center rounded-[2px] border border-charcoal px-4 text-xs font-semibold uppercase tracking-[0.12em] text-charcoal hover:bg-charcoal hover:text-white"
          >
            Virtual Campus ({courseProgress.length})
          </Link>
          <Link
            href="/student/attendance"
            className="inline-flex h-10 items-center justify-center rounded-[2px] bg-charcoal px-4 text-xs font-semibold uppercase tracking-[0.12em] text-white"
          >
            View Attendance
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Active Classes"
          value={classes.length}
          helper="Assigned teaching groups"
          accent
        />
        <StatCard
          label="Next Scheduled Class"
          value={nextSession ? nextSession.scheduledDate : "—"}
          helper={
            nextSession
              ? `${nextSession.startTime} (${nextSession.timeZone})`
              : "No upcoming sessions"
          }
        />
        <StatCard
          label="Attendance Rate"
          value={
            attendanceData.summary.attendancePercentage !== null
              ? `${attendanceData.summary.attendancePercentage}%`
              : "—"
          }
          helper={`${attendanceData.summary.totalEligibleRecorded} eligible sessions`}
        />
        <StatCard
          label="Recorded Sessions"
          value={attendanceData.records.length}
          helper="Verified attendance records"
        />
      </div>

      <Card padding="md">
        <CardHeader>
          <CardTitle>Upcoming Sessions</CardTitle>
        </CardHeader>
        {upcoming.length === 0 ? (
          <EmptyState
            title="No upcoming classes scheduled yet"
            description="Once you are assigned to an active class group and sessions are generated, your schedule will appear here."
          />
        ) : (
          <div className="space-y-3">
            {upcoming.slice(0, 5).map((s) => (
              <div
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-[2px] border border-border-gray bg-ivory/60 p-4"
              >
                <div>
                  <p className="font-medium text-charcoal">
                    {s.scheduledDate} · {s.startTime}–{s.endTime} ({s.timeZone})
                  </p>
                  <p className="text-xs text-neutral-gray">
                    Program: {s.programId} · Modality: {s.modality}
                  </p>
                </div>
                <Badge variant="gold">{s.status}</Badge>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
