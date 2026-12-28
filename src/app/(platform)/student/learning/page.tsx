import Link from "next/link";
import { requirePermission } from "@/lib/auth/server-auth";
import {
  listCourseLessons,
  listCourses,
  resolveUserAccessMemberships,
} from "@/lib/db/repositories/courses.repository";
import {
  listStudentCourseProgress,
  listStudentLessonProgress,
} from "@/lib/db/repositories/lms-progress.repository";
import { calculateCourseCompletion, canUserAccessCourse } from "@/lib/lms/lms-engine";
import { Badge, Card, EmptyState, PageHeader, StatCard } from "@/components/ui";

export default async function StudentLearningHomePage() {
  const user = await requirePermission("courses:read");
  const [publishedCourses, memberships, courseProgress, lessonProgress] =
    await Promise.all([
      listCourses({ status: "published" }),
      resolveUserAccessMemberships(user),
      listStudentCourseProgress({ studentId: user.uid }),
      listStudentLessonProgress({ studentId: user.uid, limit: 20 }),
    ]);

  const accessibleCourses = publishedCourses.filter(
    (course) => canUserAccessCourse({ user, course, ...memberships }).allowed
  );

  const courseCards = await Promise.all(
    accessibleCourses.map(async (course) => {
      const lessons = await listCourseLessons(course.id);
      const myLessons = lessonProgress.filter((p) => p.courseId === course.id);
      const completion = calculateCourseCompletion(lessons, myLessons);
      const prog = courseProgress.find((p) => p.courseId === course.id);
      return { course, completion, lastActivityAt: prog?.lastActivityAt ?? null };
    })
  );

  const completedCourses = courseCards.filter((c) => c.completion.isCompleted).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <PageHeader
          eyebrow="Renacer Music Campus"
          title="My Digital Learning"
          description="Your authorized online and hybrid courses, curriculum sequence, and confirmed lesson progress."
        />
        <Link
          href="/student/course-catalog"
          className="inline-flex h-10 items-center rounded-[2px] border border-charcoal px-4 text-xs font-semibold uppercase tracking-[0.12em] text-charcoal hover:bg-charcoal hover:text-white"
        >
          Browse Course Catalog
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Accessible Courses"
          value={String(courseCards.length)}
          helper="Published & authorized for your account"
        />
        <StatCard
          label="Completed Courses"
          value={String(completedCourses)}
          helper="All required lessons confirmed"
        />
        <StatCard
          label="Recently Accessed Lessons"
          value={String(lessonProgress.length)}
          helper="Tracked with saved playback position"
        />
      </div>

      {courseCards.length === 0 ? (
        <EmptyState
          title="No digital courses available yet"
          description="Once courses are published for your enrolled program or assigned to you, they will appear here."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {courseCards.map(({ course, completion, lastActivityAt }) => (
            <Card key={course.id}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs uppercase tracking-wider text-gold-700">
                    {course.programId} · {course.academicLevelId}
                  </p>
                  <h3 className="mt-1 font-serif text-lg text-charcoal">
                    {course.title.en || course.title.es}
                  </h3>
                </div>
                <Badge variant={completion.isCompleted ? "success" : "gold"}>
                  {completion.percentage}%
                </Badge>
              </div>
              <p className="mt-2 text-sm text-neutral-gray">
                {course.description.en || course.description.es}
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-gray">
                <span>
                  {completion.completedRequired}/{completion.totalRequired} required lessons
                  {lastActivityAt ? ` · Last active ${lastActivityAt.slice(0, 10)}` : ""}
                </span>
                {completion.nextRecommendedLessonId ? (
                  <Link
                    href={`/student/learning/${course.id}/lessons/${completion.nextRecommendedLessonId}`}
                    className="font-medium text-gold-700 hover:underline"
                  >
                    Continue Next Lesson →
                  </Link>
                ) : (
                  <span>No published lessons yet</span>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
