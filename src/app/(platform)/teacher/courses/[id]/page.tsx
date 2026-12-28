import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePermission } from "@/lib/auth/server-auth";
import {
  getCourseById,
  listCourseLessons,
  listCourseModules,
} from "@/lib/db/repositories/courses.repository";
import { listStudentCourseProgress } from "@/lib/db/repositories/lms-progress.repository";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui";

export default async function TeacherCourseDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePermission("courses:read");
  const { id } = await params;
  const course = await getCourseById(id);

  if (!course || (user.role === "teacher" && course.instructorId !== user.uid)) {
    notFound();
  }

  const [modules, lessons, progress] = await Promise.all([
    listCourseModules(id),
    listCourseLessons(id),
    listStudentCourseProgress({ courseId: id }),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <PageHeader
          eyebrow="Faculty Virtual Campus"
          title={`${course.code} — ${course.title.en || course.title.es}`}
          description={`${course.programId} · ${course.academicLevelId} · ${modules.length} module(s) · ${lessons.length} lesson(s)`}
        />
        <Link href="/teacher/courses" className="text-sm text-gold-700 hover:underline">
          ← Back to Courses
        </Link>
      </div>

      <Card>
        <h3 className="mb-3 font-serif text-lg text-charcoal">
          Enrolled Learner Activity ({progress.length})
        </h3>
        {progress.length === 0 ? (
          <EmptyState
            title="No student activity recorded yet"
            description="Student course progress will appear as learners engage with lessons."
          />
        ) : (
          <div className="space-y-2 text-sm">
            {progress.map((p) => (
              <div
                key={p.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded border border-border-gray p-3"
              >
                <div>
                  <p className="font-medium text-charcoal">Student {p.studentId}</p>
                  <p className="text-xs text-neutral-gray">
                    {p.completedRequiredLessonsCount}/{p.totalRequiredLessonsCount} required lessons · Last active {p.lastActivityAt.slice(0, 10)}
                  </p>
                </div>
                <Badge variant={p.isCompleted ? "success" : "gold"}>
                  {p.completionPercentage}%
                </Badge>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card>
        <h3 className="mb-3 font-serif text-lg text-charcoal">Modules & Lessons Preview</h3>
        {modules.length === 0 ? (
          <EmptyState
            title="No modules published"
            description="Academic administration manages institutional course curricula."
          />
        ) : (
          <div className="space-y-3">
            {modules.map((m) => (
              <div key={m.id} className="rounded border border-border-gray p-3">
                <p className="font-medium text-charcoal">
                  Module {m.order}: {m.title}
                </p>
                <ul className="mt-2 space-y-1 text-xs text-neutral-gray">
                  {lessons
                    .filter((l) => l.moduleId === m.id)
                    .map((l) => (
                      <li key={l.id}>
                        {l.order}. {l.title} ({l.lessonType.replace(/_/g, " ")})
                      </li>
                    ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
