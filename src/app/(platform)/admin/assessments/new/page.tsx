import { requirePermission } from "@/lib/auth/server-auth";
import { PageHeader } from "@/components/ui";
import { AssessmentCreateForm } from "@/components/admin/AssessmentCreateForm";

export default async function NewAssessmentPage() {
  await requirePermission("assessments:write");

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Evaluation & Progress"
        title="Create Assessment"
        description="Configure an academic evaluation connected to an official program, level, subject, and optional class group."
      />
      <AssessmentCreateForm />
    </div>
  );
}
