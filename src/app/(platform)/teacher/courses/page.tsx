import Link from "next/link";
import { requirePermission } from "@/lib/auth/server-auth";
import { listCourses } from "@/lib/db/repositories/courses.repository";
import { listStudentCourseProgress } from "@/lib/db/repositories/lms-progress.repository";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui";

export default async function TeacherCoursesPage() {
  const user = await requirePermission("courses:read");
  const courses = await listCourses({
    instructorId: user.role === "teacher" ? user.uid : undefined,
  });
  const allProgress = await listStudentCourseProgress();

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Faculty Virtual Campus"
        title="My Digital Courses"
        description="Review your assigned digital courses, module structures, and enrolled student completion activity."
      />

      {courses.length === 0 ? (
        <EmptyState
          title="No digital courses assigned"
          description="Courses where you are assigned as instructor will appear here."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {courses.map((c) => {
            const learners = allProgress.filter((p) => p.courseId === c.id);
            const completed = learners.filter((p) => p.isCompleted).length;
            return (
              <Card key={c.id}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <Link
                      href={`/teacher/courses/${c.id}`}
                      className="font-serif text-lg text-charcoal hover:text-gold-700 hover:underline"
                    >
                      {c.code} — {c.title.en || c.title.es}
                    </Link>
                    <p className="mt-1 text-xs text-neutral-gray">
                      {c.programId} · {c.academicLevelId} · {c.modality}
                    </p>
                  </div>
                  <Badge variant={c.status === "published" ? "success" : "default"}>
                    {c.status}
                  </Badge>
                </div>
                <div className="mt-4 flex items-center justify-between text-xs text-neutral-gray">
                  <span>
                    {learners.length} active learner(s) · {completed} completed
                  </span>
                  <Link
                    href={`/teacher/courses/${c.id}`}
                    className="font-medium text-gold-700 hover:underline"
                  >
                    Inspect Course →
                  </Link>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
