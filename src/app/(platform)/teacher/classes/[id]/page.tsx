import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireRoles } from "@/lib/auth/server-auth";
import {
  getClassGroupById,
  listClassAssignments,
} from "@/lib/db/repositories/classes.repository";
import { listClassSessions } from "@/lib/db/repositories/sessions.repository";
import { getCurriculumById } from "@/lib/db/repositories/curriculum.repository";
import { listLessons } from "@/lib/db/repositories/lessons.repository";
import {
  Badge,
  Card,
  CardHeader,
  CardTitle,
  EmptyState,
} from "@/components/ui";

export default async function TeacherClassDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireRoles(["teacher", "super_admin"]);
  const { id } = await params;
  const cls = await getClassGroupById(id).catch(() => null);

  if (!cls) notFound();
  if (user.role === "teacher" && cls.teacherId !== user.uid) {
    notFound();
  }

  const [assignments, sessionsRes, curriculum, lessonsRes] = await Promise.all([
    listClassAssignments({ classGroupId: id, activeOnly: true }).catch(() => []),
    listClassSessions({ classGroupId: id, limit: 20 }).catch(() => ({
      items: [],
      nextCursor: null,
    })),
    getCurriculumById(cls.curriculumId).catch(() => null),
    listLessons({
      programId: cls.programId,
      status: "published",
      limit: 20,
    }).catch(() => ({ items: [], nextCursor: null })),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-eyebrow text-gold mb-1">
            {cls.code} · {cls.programId} · {cls.academicLevelId}
          </p>
          <h1 className="font-display text-3xl font-medium text-charcoal">
            {cls.name}
          </h1>
          <div className="mt-2 flex flex-wrap gap-2">
            <Badge variant="gold">{cls.modality}</Badge>
            <Badge variant="default">
              Roster: {assignments.length} / {cls.maxCapacity}
            </Badge>
          </div>
        </div>
        <Link
          href="/teacher/classes"
          className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-charcoal hover:text-gold"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>My Classes</span>
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card padding="md">
          <CardHeader>
            <CardTitle>Enrolled Student Roster</CardTitle>
          </CardHeader>
          {assignments.length === 0 ? (
            <EmptyState
              title="No active students assigned"
              description="Students assigned to this class will appear here."
            />
          ) : (
            <ul className="divide-y divide-border-gray text-sm">
              {assignments.map((a) => (
                <li key={a.id} className="py-2.5 flex justify-between">
                  <span className="font-medium text-charcoal">{a.studentId}</span>
                  <Badge variant="success">{a.status}</Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card padding="md">
          <CardHeader>
            <CardTitle>Assigned Curriculum &amp; Lessons</CardTitle>
          </CardHeader>
          <p className="text-sm font-medium text-charcoal mb-3">
            {curriculum ? `${curriculum.title} (v${curriculum.currentVersionNumber})` : cls.curriculumId}
          </p>
          {lessonsRes.items.length === 0 ? (
            <p className="text-xs text-neutral-gray">
              No published lesson plans available for this program yet.
            </p>
          ) : (
            <ul className="space-y-2 text-sm">
              {lessonsRes.items.map((l) => (
                <li
                  key={l.id}
                  className="rounded-[2px] border border-border-gray bg-ivory/60 px-3 py-2 flex justify-between"
                >
                  <span>{l.title}</span>
                  <span className="text-xs text-neutral-gray">
                    {l.suggestedDurationMinutes}m
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card padding="md">
        <CardHeader>
          <CardTitle>Class Sessions</CardTitle>
          <Link
            href="/teacher/sessions"
            className="text-xs font-semibold uppercase tracking-[0.12em] text-gold hover:underline"
          >
            Open Teaching Workspace
          </Link>
        </CardHeader>
        {sessionsRes.items.length === 0 ? (
          <EmptyState
            title="No sessions scheduled yet"
            description="Sessions generated for this class group will appear here."
          />
        ) : (
          <div className="space-y-2">
            {sessionsRes.items.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between rounded-[2px] border border-border-gray bg-ivory/60 px-4 py-2.5 text-sm"
              >
                <span>
                  {s.scheduledDate} · {s.startTime}–{s.endTime} ({s.timeZone})
                </span>
                <Badge variant="gold">{s.status}</Badge>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
