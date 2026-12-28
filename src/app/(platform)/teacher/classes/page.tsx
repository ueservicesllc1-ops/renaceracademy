import Link from "next/link";
import { requireRoles } from "@/lib/auth/server-auth";
import { listClassGroups } from "@/lib/db/repositories/classes.repository";
import { Badge, Card, EmptyState } from "@/components/ui";

export default async function TeacherClassesPage() {
  const user = await requireRoles(["teacher", "super_admin"]);
  const teacherFilter = user.role === "super_admin" ? undefined : user.uid;
  const classes = await listClassGroups({ teacherId: teacherFilter }).catch(
    () => []
  );

  return (
    <div className="space-y-6">
      <div>
        <p className="text-eyebrow text-gold mb-1">Teacher Portal</p>
        <h1 className="font-display text-3xl font-medium text-charcoal">
          My Assigned Classes
        </h1>
        <p className="mt-1 text-sm text-neutral-gray">
          View only class groups assigned to you by Academic Administration.
        </p>
      </div>

      {classes.length === 0 ? (
        <EmptyState
          title="No classes assigned yet"
          description="Class groups assigned to your faculty profile will appear here."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {classes.map((cls) => (
            <Link key={cls.id} href={`/teacher/classes/${cls.id}`}>
              <Card padding="md" className="h-full transition-colors hover:border-gold">
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="gold">{cls.programId}</Badge>
                  <Badge variant="default">{cls.academicLevelId}</Badge>
                </div>
                <h2 className="mt-3 font-display text-xl font-medium text-charcoal">
                  {cls.name}
                </h2>
                <p className="mt-1 text-xs text-neutral-gray">{cls.code}</p>
                <div className="mt-4 flex items-center justify-between border-t border-border-gray pt-3 text-xs text-neutral-gray">
                  <span>{cls.modality}</span>
                  <span>
                    {cls.currentEnrolledCount} / {cls.maxCapacity} students
                  </span>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
