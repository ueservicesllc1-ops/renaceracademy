import { checkUserPermission, requirePermission } from "@/lib/auth/server-auth";
import { PageHeader } from "@/components/ui";
import { CourseDetailClient } from "@/components/admin/CourseDetailClient";

export default async function AdminCourseDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePermission("courses:read");
  const canPublish = checkUserPermission(user, "courses:publish");
  const canManageAccess = checkUserPermission(user, "course_access:manage");
  const { id } = await params;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Virtual Campus (LMS)"
        title="Digital Course Management"
        description="Manage publication lifecycle, curriculum linkage, and explicit student course access."
      />
      <CourseDetailClient
        courseId={id}
        canPublish={canPublish}
        canManageAccess={canManageAccess}
      />
    </div>
  );
}
