import { requirePermission } from "@/lib/auth/server-auth";
import { PageHeader } from "@/components/ui";
import { TuitionPlanCreateForm } from "@/components/admin/TuitionPlanCreateForm";

export default async function NewTuitionPlanPage() {
  await requirePermission("tuition:manage");

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Finance & Billing"
        title="Create Tuition Plan"
        description="Define enrollment fees, monthly tuition, and billing frequency in USD."
      />
      <TuitionPlanCreateForm />
    </div>
  );
}
