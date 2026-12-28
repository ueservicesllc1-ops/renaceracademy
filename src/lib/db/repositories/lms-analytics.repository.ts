import {
  listCourseAccessAssignments,
  listCourses,
} from "./courses.repository";
import {
  listStudentCourseProgress,
  listStudentLessonProgress,
} from "./lms-progress.repository";

export interface LmsAnalyticsSummary {
  publishedCoursesCount: number;
  draftCoursesCount: number;
  activeCourseEnrollmentsCount: number;
  completedCoursesCount: number;
  averageCompletionRate: number | null;
  totalLessonsCompleted: number;
  studentsInProgressCount: number;
  courseBreakdown: Array<{
    courseId: string;
    code: string;
    title: string;
    programId: string;
    activeLearners: number;
    completedLearners: number;
    averageCompletion: number | null;
  }>;
}

/**
 * Computes real LMS engagement and completion metrics from Firestore.
 * Course completion reflects confirmed required lesson completions, never mere video views.
 */
export async function getLmsAnalyticsSummary(filters?: {
  programId?: string;
  courseId?: string;
  teacherId?: string;
  studentId?: string;
}): Promise<LmsAnalyticsSummary> {
  const [courses, courseProgress, lessonProgress, explicitAssignments] =
    await Promise.all([
      listCourses({
        programId: filters?.programId,
        instructorId: filters?.teacherId,
      }),
      listStudentCourseProgress({
        courseId: filters?.courseId,
        studentId: filters?.studentId,
      }),
      listStudentLessonProgress({
        courseId: filters?.courseId,
        studentId: filters?.studentId,
      }),
      listCourseAccessAssignments({
        courseId: filters?.courseId,
        studentId: filters?.studentId,
        activeOnly: true,
      }),
    ]);

  const filteredCourses = filters?.courseId
    ? courses.filter((c) => c.id === filters.courseId)
    : courses;
  const courseIds = new Set(filteredCourses.map((c) => c.id));

  const scopedCourseProgress = courseProgress.filter((p) =>
    courseIds.has(p.courseId)
  );
  const scopedLessonProgress = lessonProgress.filter((p) =>
    courseIds.has(p.courseId)
  );

  const publishedCoursesCount = filteredCourses.filter(
    (c) => c.status === "published"
  ).length;
  const draftCoursesCount = filteredCourses.filter(
    (c) => c.status === "draft"
  ).length;

  const activeLearnersSet = new Set([
    ...scopedCourseProgress.map((p) => `${p.courseId}_${p.studentId}`),
    ...explicitAssignments
      .filter((a) => courseIds.has(a.courseId))
      .map((a) => `${a.courseId}_${a.studentId}`),
  ]);

  const completedCoursesCount = scopedCourseProgress.filter(
    (p) => p.isCompleted
  ).length;
  const studentsInProgressCount = scopedCourseProgress.filter(
    (p) => !p.isCompleted && p.completionPercentage < 100
  ).length;
  const averageCompletionRate =
    scopedCourseProgress.length > 0
      ? Math.round(
          scopedCourseProgress.reduce(
            (sum, p) => sum + p.completionPercentage,
            0
          ) / scopedCourseProgress.length
        )
      : null;

  const totalLessonsCompleted = scopedLessonProgress.filter(
    (l) => l.completed
  ).length;

  const courseBreakdown = filteredCourses.map((c) => {
    const entries = scopedCourseProgress.filter((p) => p.courseId === c.id);
    const completed = entries.filter((p) => p.isCompleted).length;
    const avg =
      entries.length > 0
        ? Math.round(
            entries.reduce((sum, p) => sum + p.completionPercentage, 0) /
              entries.length
          )
        : null;
    return {
      courseId: c.id,
      code: c.code,
      title: c.title.en || c.title.es,
      programId: c.programId,
      activeLearners: entries.length,
      completedLearners: completed,
      averageCompletion: avg,
    };
  });

  return {
    publishedCoursesCount,
    draftCoursesCount,
    activeCourseEnrollmentsCount: activeLearnersSet.size,
    completedCoursesCount,
    averageCompletionRate,
    totalLessonsCompleted,
    studentsInProgressCount,
    courseBreakdown,
  };
}
