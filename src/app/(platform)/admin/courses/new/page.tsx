import { requirePermission } from "@/lib/auth/server-auth";
import { PageHeader } from "@/components/ui";
import { CourseCreateForm } from "@/components/admin/CourseCreateForm";

export default async function NewCoursePage() {
  await requirePermission("courses:write");

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Virtual Campus (LMS)"
        title="Create Digital Course"
        description="Connect a new digital course to an official academic program, level, curriculum version, and access policy."
      />
      <CourseCreateForm />
    </div>
  );
}
