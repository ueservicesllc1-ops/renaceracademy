import { checkUserPermission, requirePermission } from "@/lib/auth/server-auth";
import { PageHeader } from "@/components/ui";
import { AssessmentDetailClient } from "@/components/admin/AssessmentDetailClient";

export default async function AdminAssessmentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePermission("assessments:read");
  const canWrite = checkUserPermission(user, "assessments:write");
  const { id } = await params;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Evaluation & Progress"
        title="Assessment Detail & Rubric"
        description="Configure program-specific evaluation criteria, weights, and review recorded results."
      />
      <AssessmentDetailClient assessmentId={id} canWrite={canWrite} />
    </div>
  );
}
