import { requirePermission } from "@/lib/auth/server-auth";
import {
  listCourseAccessRequests,
  listCourses,
  resolveUserAccessMemberships,
} from "@/lib/db/repositories/courses.repository";
import { canUserAccessCourse } from "@/lib/lms/lms-engine";
import { PageHeader } from "@/components/ui";
import { StudentCourseCatalogClient } from "@/components/student/StudentCourseCatalogClient";

export default async function StudentCourseCatalogPage() {
  const user = await requirePermission("courses:read");
  const [publishedCourses, memberships, requests] = await Promise.all([
    listCourses({ status: "published" }),
    resolveUserAccessMemberships(user),
    listCourseAccessRequests({ studentId: user.uid }),
  ]);

  const accessibleIds = publishedCourses
    .filter((course) => canUserAccessCourse({ user, course, ...memberships }).allowed)
    .map((c) => c.id);

  const pendingRequestCourseIds = requests
    .filter((r) => r.status === "pending")
    .map((r) => r.courseId);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Renacer Music Campus"
        title="Course Catalog"
        description="Explore published digital courses and submit access requests where administrative approval is required."
      />
      <StudentCourseCatalogClient
        courses={publishedCourses}
        accessibleIds={accessibleIds}
        pendingRequestCourseIds={pendingRequestCourseIds}
      />
    </div>
  );
}
