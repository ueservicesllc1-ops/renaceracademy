import { checkUserPermission, requirePermission } from "@/lib/auth/server-auth";
import { PageHeader } from "@/components/ui";
import { CoursesAdminClient } from "@/components/admin/CoursesAdminClient";

export default async function AdminCoursesPage() {
  const user = await requirePermission("courses:read");
  const canWrite = checkUserPermission(user, "courses:write");

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Virtual Campus (LMS)"
        title="Digital Courses"
        description="Create, publish, and configure online and hybrid courses connected to official academy curricula."
      />
      <CoursesAdminClient canWrite={canWrite} />
    </div>
  );
}
