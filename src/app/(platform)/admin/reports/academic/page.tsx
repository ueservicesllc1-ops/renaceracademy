import { requirePermission } from "@/lib/auth/server-auth";
import { PageHeader } from "@/components/ui";
import { AcademicReportsClient } from "@/components/admin/AcademicReportsClient";

export default async function AdminAcademicReportsPage() {
  await requirePermission("progress:read");

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Evaluation & Progress"
        title="Academic Performance Reports"
        description="Real-time institutional analytics across assessments, competencies, and level progression."
      />
      <AcademicReportsClient />
    </div>
  );
}
