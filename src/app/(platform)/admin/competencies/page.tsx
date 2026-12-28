import { checkUserPermission, requirePermission } from "@/lib/auth/server-auth";
import { PageHeader } from "@/components/ui";
import { CompetenciesAdminClient } from "@/components/admin/CompetenciesAdminClient";

export default async function AdminCompetenciesPage() {
  const user = await requirePermission("competencies:read");
  const canEvaluate = checkUserPermission(user, "competencies:evaluate");

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Evaluation & Progress"
        title="Competency Tracking"
        description="Record and review evidence-backed musical, technical, theoretical, and performance competencies."
      />
      <CompetenciesAdminClient canEvaluate={canEvaluate} />
    </div>
  );
}
