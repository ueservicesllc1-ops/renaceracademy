import { requireRoles } from "@/lib/auth/server-auth";
import { listSchedules } from "@/lib/db/repositories/schedules.repository";
import { DAY_NAMES } from "@/lib/db/operations-models";
import { Badge, Card, EmptyState } from "@/components/ui";

export default async function TeacherSchedulePage() {
  const user = await requireRoles(["teacher", "super_admin"]);
  const teacherFilter = user.role === "super_admin" ? undefined : user.uid;
  const schedules = await listSchedules({
    teacherId: teacherFilter,
    status: "active",
  }).catch(() => []);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-eyebrow text-gold mb-1">Teacher Portal</p>
        <h1 className="font-display text-3xl font-medium text-charcoal">
          My Teaching Schedule
        </h1>
        <p className="mt-1 text-sm text-neutral-gray">
          Weekly recurring schedule displayed in the configured institutional time zone.
        </p>
      </div>

      {schedules.length === 0 ? (
        <EmptyState
          title="No active teaching schedules"
          description="Recurring class schedules assigned to you will appear in this weekly calendar."
        />
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-7">
          {DAY_NAMES.map((dayName, idx) => {
            const items = schedules.filter((s) => s.dayOfWeek === idx);
            return (
              <Card key={dayName} variant="ivory" padding="sm" className="min-h-40">
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-gold mb-2">
                  {dayName.slice(0, 3)}
                </p>
                {items.length === 0 ? (
                  <p className="text-xs text-neutral-gray">—</p>
                ) : (
                  <div className="space-y-2">
                    {items.map((s) => (
                      <div
                        key={s.id}
                        className="rounded-[2px] border border-border-gray bg-white p-2 text-xs"
                      >
                        <p className="font-semibold text-charcoal">
                          {s.startTime}–{s.endTime}
                        </p>
                        <p className="text-neutral-gray">{s.programId}</p>
                        <Badge variant="default" className="mt-1">
                          {s.modality}
                        </Badge>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
