import { checkUserPermission, requirePermission } from "@/lib/auth/server-auth";
import { PageHeader } from "@/components/ui";
import { TuitionPlansAdminClient } from "@/components/admin/TuitionPlansAdminClient";

export default async function AdminTuitionPlansPage() {
  const user = await requirePermission("finance:read");
  const canManage = checkUserPermission(user, "tuition:manage");

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Finance & Billing"
        title="Tuition & Pricing Plans"
        description="Configure program, academic-level, and modality pricing plans. Changing a plan never alters existing invoices."
      />
      <TuitionPlansAdminClient canManage={canManage} />
    </div>
  );
}
