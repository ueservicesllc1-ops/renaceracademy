import { isAccountAccessible, isAdminRole } from "@/lib/auth/roles";
import type { UserDocument } from "@/lib/db/models";
import type {
  CourseLessonDocument,
  CourseModuleDocument,
  DigitalCourseDocument,
  StudentLessonProgressDocument,
} from "@/lib/db/lms-models";

export interface CourseAccessContext {
  user: Pick<UserDocument, "uid" | "role" | "accountStatus">;
  course: Pick<
    DigitalCourseDocument,
    "id" | "programId" | "instructorId" | "accessPolicy" | "allowedClassGroupIds" | "status"
  >;
  enrolledProgramIds?: string[];
  assignedClassGroupIds?: string[];
  explicitlyAuthorizedCourseIds?: string[];
  teacherAssignedProgramIds?: string[];
}

/**
 * Authoritative server-side course access check.
 * - Inactive/suspended accounts are always denied.
 * - Administrators have full preview/management access.
 * - Parents do NOT have default access to private LMS course materials.
 * - Teachers can access courses they instruct or programs they are assigned to teach.
 * - Students can ONLY access published courses matching the course's access policy.
 */
export function canUserAccessCourse(ctx: CourseAccessContext): {
  allowed: boolean;
  reason: string;
} {
  const { user, course } = ctx;

  if (!isAccountAccessible(user.accountStatus)) {
    return { allowed: false, reason: "Account is not active" };
  }

  if (isAdminRole(user.role)) {
    return { allowed: true, reason: "Administrator access" };
  }

  if (user.role === "parent") {
    return {
      allowed: false,
      reason: "Parents do not have default access to private LMS course content",
    };
  }

  if (user.role === "teacher") {
    const isInstructor = course.instructorId === user.uid;
    const isProgramTeacher = Boolean(
      ctx.teacherAssignedProgramIds?.includes(course.programId)
    );
    if (isInstructor || isProgramTeacher) {
      return { allowed: true, reason: "Authorized course instructor" };
    }
    return {
      allowed: false,
      reason: "Teacher is not assigned to this course or program",
    };
  }

  // Student access rules
  if (course.status !== "published") {
    return { allowed: false, reason: "Course is not published" };
  }

  const enrolledPrograms = ctx.enrolledProgramIds ?? [];
  const assignedClasses = ctx.assignedClassGroupIds ?? [];
  const explicitCourses = ctx.explicitlyAuthorizedCourseIds ?? [];

  if (explicitCourses.includes(course.id)) {
    return { allowed: true, reason: "Explicit student course assignment" };
  }

  switch (course.accessPolicy) {
    case "program_enrolled":
      if (enrolledPrograms.includes(course.programId)) {
        return { allowed: true, reason: "Active program enrollment" };
      }
      return {
        allowed: false,
        reason: "Requires active enrollment in this academic program",
      };

    case "class_assigned":
      if (
        course.allowedClassGroupIds.some((cid) => assignedClasses.includes(cid))
      ) {
        return { allowed: true, reason: "Active class group assignment" };
      }
      return {
        allowed: false,
        reason: "Requires assignment to an authorized class group",
      };

    case "assigned_students":
    case "explicitly_authorized":
      return {
        allowed: false,
        reason: "Requires explicit administrative course authorization",
      };

    default:
      return { allowed: false, reason: "Unsupported course access policy" };
  }
}

export function sortModulesAndLessons(
  modules: CourseModuleDocument[],
  lessons: CourseLessonDocument[]
): Array<{ module: CourseModuleDocument; lessons: CourseLessonDocument[] }> {
  const sortedModules = [...modules].sort((a, b) => a.order - b.order);
  return sortedModules.map((mod) => ({
    module: mod,
    lessons: lessons
      .filter((l) => l.moduleId === mod.id)
      .sort((a, b) => a.order - b.order),
  }));
}

export interface CourseCompletionSummary {
  totalRequired: number;
  completedRequired: number;
  percentage: number;
  isCompleted: boolean;
  nextRecommendedLessonId: string | null;
}

/**
 * Calculates course completion strictly from published required lessons.
 * - Optional lessons (`requiredForCompletion === false`) do not count as mandatory.
 * - Revisiting a lesson never duplicates progress (deduplicated by lessonId).
 * - Merely opening a lesson (`completed === false`) does NOT count as completion.
 */
export function calculateCourseCompletion(
  lessons: CourseLessonDocument[],
  progressList: StudentLessonProgressDocument[]
): CourseCompletionSummary {
  const publishedOrdered = [...lessons]
    .filter((l) => l.status === "published")
    .sort((a, b) => a.order - b.order);

  const requiredLessons = publishedOrdered.filter((l) => l.requiredForCompletion);
  const completedLessonIds = new Set(
    progressList.filter((p) => p.completed).map((p) => p.lessonId)
  );

  const completedRequired = requiredLessons.filter((l) =>
    completedLessonIds.has(l.id)
  ).length;
  const totalRequired = requiredLessons.length;

  const percentage =
    totalRequired > 0
      ? Math.round((completedRequired / totalRequired) * 100)
      : 0;
  const isCompleted = totalRequired > 0 && completedRequired === totalRequired;

  const nextRequired = requiredLessons.find(
    (l) => !completedLessonIds.has(l.id)
  );
  const nextAny = publishedOrdered.find((l) => !completedLessonIds.has(l.id));

  return {
    totalRequired,
    completedRequired,
    percentage,
    isCompleted,
    nextRecommendedLessonId: nextRequired?.id ?? nextAny?.id ?? null,
  };
}
