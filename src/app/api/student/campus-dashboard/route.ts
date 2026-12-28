import { NextResponse } from "next/server";
import { AuthorizationError, requireAuth } from "@/lib/auth/server-auth";
import { getStudentByUserId } from "@/lib/db/repositories/students.repository";
import { getAdminDb } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { toIsoString } from "@/lib/firebase/timestamps";
import { handleApiError } from "@/lib/api/error-response";

/**
 * GET /api/student/campus-dashboard
 * Aggregates real student learning progress, completed & pending lessons,
 * upcoming assignments, published assessment results, and teacher feedback.
 */
export async function GET() {
  try {
    const user = await requireAuth();
    if (user.role !== "student") {
      throw new AuthorizationError("Student role required", 403);
    }

    const student = await getStudentByUserId(user.uid);
    if (!student) {
      return NextResponse.json({
        courseProgress: [],
        completedLessonsCount: 0,
        pendingLessonsCount: 0,
        upcomingAssignments: [],
        publishedResults: [],
        teacherFeedback: [],
      });
    }

    const db = getAdminDb();
    const [courseProgSnap, lessonProgSnap, assessmentsSnap, resultsSnap, practiceSnap] =
      await Promise.all([
        db
          .collection(COLLECTIONS.studentCourseProgress)
          .where("studentId", "==", student.id)
          .limit(30)
          .get(),
        db
          .collection(COLLECTIONS.studentLessonProgress)
          .where("studentId", "==", student.id)
          .limit(200)
          .get(),
        db
          .collection(COLLECTIONS.assessments)
          .where("status", "in", ["published", "open"])
          .limit(50)
          .get(),
        db
          .collection(COLLECTIONS.assessmentResults)
          .where("studentId", "==", student.id)
          .where("status", "==", "published")
          .limit(30)
          .get(),
        db
          .collection(COLLECTIONS.practiceLogs)
          .where("studentId", "==", student.id)
          .limit(20)
          .get(),
      ]);

    const courseProgress = courseProgSnap.docs.map((doc) => {
      const d = doc.data();
      return {
        courseId: String(d.courseId ?? ""),
        completionPercentage: Number(d.completionPercentage ?? 0),
        completedRequiredLessonsCount: Number(d.completedRequiredLessonsCount ?? 0),
        totalRequiredLessonsCount: Number(d.totalRequiredLessonsCount ?? 0),
        isCompleted: Boolean(d.isCompleted),
        lastLessonId: typeof d.lastLessonId === "string" ? d.lastLessonId : null,
        lastActivityAt: toIsoString(d.lastActivityAt) ?? "",
      };
    });

    const completedLessonsCount = lessonProgSnap.docs.filter((d) =>
      Boolean(d.data().completed)
    ).length;
    const totalRequiredAcrossCourses = courseProgress.reduce(
      (sum, c) => sum + c.totalRequiredLessonsCount,
      0
    );
    const pendingLessonsCount = Math.max(
      totalRequiredAcrossCourses - completedLessonsCount,
      0
    );

    const enrolledPrograms = new Set(student.academicProgramIds);
    const upcomingAssignments = assessmentsSnap.docs
      .map((doc) => {
        const d = doc.data();
        return {
          id: doc.id,
          title: String(d.title ?? ""),
          programId: String(d.programId ?? ""),
          assessmentType: String(d.assessmentType ?? "homework_assignment"),
          submissionDeadline:
            typeof d.submissionDeadline === "string" ? d.submissionDeadline : null,
          assessmentDate: String(d.assessmentDate ?? ""),
        };
      })
      .filter((a) => enrolledPrograms.size === 0 || enrolledPrograms.has(a.programId))
      .slice(0, 12);

    // Strip privateTeacherNotes strictly; only return publicFeedback
    const publishedResults = resultsSnap.docs.map((doc) => {
      const d = doc.data();
      return {
        id: doc.id,
        assessmentId: String(d.assessmentId ?? ""),
        programId: String(d.programId ?? ""),
        percentageScore: Number(d.percentageScore ?? 0),
        performanceLabel: String(d.performanceLabel ?? ""),
        passed: Boolean(d.passed),
        publicFeedback: String(d.publicFeedback ?? ""),
        publishedAt: toIsoString(d.publishedAt) ?? "",
      };
    });

    const teacherFeedback = [
      ...publishedResults
        .filter((r) => r.publicFeedback.trim().length > 0)
        .map((r) => ({
          id: `res_${r.id}`,
          source: "assessment" as const,
          date: r.publishedAt.slice(0, 10),
          feedback: r.publicFeedback,
          referenceId: r.assessmentId,
        })),
      ...practiceSnap.docs
        .map((doc) => {
          const d = doc.data();
          return {
            id: `prac_${doc.id}`,
            source: "practice_log" as const,
            date: String(d.practiceDate ?? ""),
            feedback: String(d.teacherFeedback ?? ""),
            referenceId: doc.id,
          };
        })
        .filter((f) => f.feedback.trim().length > 0),
    ].sort((a, b) => b.date.localeCompare(a.date));

    return NextResponse.json({
      courseProgress,
      completedLessonsCount,
      pendingLessonsCount,
      upcomingAssignments,
      publishedResults,
      teacherFeedback,
    });
  } catch (error) {
    return handleApiError(error, "Failed to load student campus dashboard");
  }
}
