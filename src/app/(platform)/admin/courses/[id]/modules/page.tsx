import { checkUserPermission, requirePermission } from "@/lib/auth/server-auth";
import { PageHeader } from "@/components/ui";
import { CourseModulesClient } from "@/components/admin/CourseModulesClient";

export default async function AdminCourseModulesPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePermission("courses:read");
  const canWrite = checkUserPermission(user, "courses:write");
  const { id } = await params;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Virtual Campus (LMS)"
        title="Course Modules & Lessons"
        description="Organize modules, reuse existing academic lessons, link assessments, and attach private B2 media."
      />
      <CourseModulesClient courseId={id} canWrite={canWrite} />
    </div>
  );
}
