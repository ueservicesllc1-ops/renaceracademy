import { checkUserPermission, requirePermission } from "@/lib/auth/server-auth";
import { PageHeader } from "@/components/ui";
import { AssessmentsAdminClient } from "@/components/admin/AssessmentsAdminClient";

export default async function AdminAssessmentsPage() {
  const user = await requirePermission("assessments:read");
  const canWrite = checkUserPermission(user, "assessments:write");

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Evaluation & Progress"
        title="Assessments"
        description="Manage institutional assessment templates, class evaluations, flexible rubrics, and grading weights."
      />
      <AssessmentsAdminClient canWrite={canWrite} />
    </div>
  );
}
