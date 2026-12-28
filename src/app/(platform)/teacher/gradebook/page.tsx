import { requirePermission } from "@/lib/auth/server-auth";
import { PageHeader } from "@/components/ui";
import { TeacherGradebookClient } from "@/components/teacher/TeacherGradebookClient";

export default async function TeacherGradebookPage() {
  await requirePermission("grades:read");

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Faculty Gradebook"
        title="Class Gradebook"
        description="Review published and draft scores alongside weighted performance summaries for your assigned classes."
      />
      <TeacherGradebookClient />
    </div>
  );
}
