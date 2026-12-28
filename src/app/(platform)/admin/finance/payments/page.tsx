import { checkUserPermission, requirePermission } from "@/lib/auth/server-auth";
import { PageHeader } from "@/components/ui";
import { PaymentsAdminClient } from "@/components/admin/PaymentsAdminClient";

export default async function AdminPaymentsPage() {
  const user = await requirePermission("payments:read");
  const canVerify = checkUserPermission(user, "payments:verify");
  const canRefund = checkUserPermission(user, "payments:refund");

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Finance & Billing"
        title="Payments Ledger & Zelle Verification"
        description="Verify manual Zelle submissions, inspect immutable confirmed transactions, and record authorized refunds."
      />
      <PaymentsAdminClient canVerify={canVerify} canRefund={canRefund} />
    </div>
  );
}
