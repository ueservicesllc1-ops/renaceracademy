import { requirePermission } from "@/lib/auth/server-auth";
import { PageHeader } from "@/components/ui";
import { TeacherEvaluationWorkspaceClient } from "@/components/teacher/TeacherEvaluationWorkspaceClient";

export default async function TeacherAssessmentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePermission("assessments:evaluate");
  const { id } = await params;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Faculty Evaluation Workspace"
        title="Evaluate Student Submissions"
        description="Complete rubric criteria, save drafts, return work for revision, or publish grades."
      />
      <TeacherEvaluationWorkspaceClient assessmentId={id} />
    </div>
  );
}
