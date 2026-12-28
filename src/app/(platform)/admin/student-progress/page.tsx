import { checkUserPermission, requirePermission } from "@/lib/auth/server-auth";
import { PageHeader } from "@/components/ui";
import { StudentProgressAdminClient } from "@/components/admin/StudentProgressAdminClient";

export default async function AdminStudentProgressPage() {
  const user = await requirePermission("progress:read");
  const canApprove = checkUserPermission(user, "progression:approve");

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Evaluation & Progress"
        title="Student Progress & Level Progression"
        description="Monitor student academic standing and authorize controlled academic level promotions."
      />
      <StudentProgressAdminClient canApprove={canApprove} />
    </div>
  );
}
