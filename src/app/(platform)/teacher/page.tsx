import Link from "next/link";
import { requireRoles } from "@/lib/auth/server-auth";
import { listClassGroups } from "@/lib/db/repositories/classes.repository";
import { listClassSessions } from "@/lib/db/repositories/sessions.repository";
import { listAttendance } from "@/lib/db/repositories/attendance.repository";
import {
  Badge,
  Card,
  CardHeader,
  CardTitle,
  EmptyState,
  StatCard,
} from "@/components/ui";

export default async function TeacherOverviewPage() {
  const user = await requireRoles(["teacher", "super_admin"]);
  const teacherFilter = user.role === "super_admin" ? undefined : user.uid;
  const todayIso = new Date().toISOString().slice(0, 10);

  const [classes, sessionsRes, attendance] = await Promise.all([
    listClassGroups({ teacherId: teacherFilter }).catch(() => []),
    listClassSessions({ teacherId: teacherFilter, limit: 50 }).catch(() => ({
      items: [],
      nextCursor: null,
    })),
    listAttendance({ teacherId: teacherFilter }).catch(() => []),
  ]);

  const sessions = sessionsRes.items;
  const todaySessions = sessions.filter((s) => s.scheduledDate === todayIso);
  const upcomingSessions = sessions.filter(
    (s) => s.scheduledDate >= todayIso && s.status === "scheduled"
  );
  const completedSessions = sessions.filter((s) => s.status === "completed");
  const recordedSessionIds = new Set(attendance.map((a) => a.sessionId));
  const pendingAttendance = sessions.filter(
    (s) =>
      (s.status === "completed" || s.scheduledDate <= todayIso) &&
      s.status !== "cancelled" &&
      s.status !== "rescheduled" &&
      !recordedSessionIds.has(s.id)
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-eyebrow text-gold mb-1">Teacher Workspace</p>
          <h1 className="font-display text-3xl font-medium text-charcoal">
            Welcome, {user.fullName}
          </h1>
          <p className="mt-1 text-sm text-neutral-gray">
            Live overview of your assigned classes, sessions, and attendance.
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href="/teacher/sessions"
            className="inline-flex h-10 items-center justify-center rounded-[2px] bg-charcoal px-4 text-xs font-semibold uppercase tracking-[0.12em] text-white"
          >
            Session Workspace
          </Link>
          <Link
            href="/teacher/attendance"
            className="inline-flex h-10 items-center justify-center rounded-[2px] border border-gold bg-gold px-4 text-xs font-semibold uppercase tracking-[0.12em] text-deep-black"
          >
            Attendance
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Assigned Classes"
          value={classes.length}
          helper="Active & open teaching groups"
          accent
        />
        <StatCard
          label="Today's Sessions"
          value={todaySessions.length}
          helper={todayIso}
        />
        <StatCard
          label="Upcoming Sessions"
          value={upcomingSessions.length}
          helper="Scheduled occurrences"
        />
        <StatCard
          label="Pending Attendance"
          value={pendingAttendance.length}
          helper={`${completedSessions.length} completed sessions`}
        />
      </div>

      <Card padding="md">
        <CardHeader>
          <CardTitle>Today&apos;s Classes</CardTitle>
          <Link
            href="/teacher/schedule"
            className="text-xs font-semibold uppercase tracking-[0.12em] text-gold hover:underline"
          >
            Full Schedule
          </Link>
        </CardHeader>
        {todaySessions.length === 0 ? (
          <EmptyState
            title="No sessions scheduled today"
            description="Your upcoming assigned sessions will appear here on their scheduled date."
          />
        ) : (
          <div className="space-y-3">
            {todaySessions.map((s) => (
              <div
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-[2px] border border-border-gray bg-ivory/60 p-4"
              >
                <div>
                  <p className="font-medium text-charcoal">
                    {s.programId} · {s.startTime}–{s.endTime} ({s.timeZone})
                  </p>
                  <p className="text-xs text-neutral-gray">
                    Class: {s.classGroupId} · Modality: {s.modality}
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
