import { checkUserPermission, requirePermission } from "@/lib/auth/server-auth";
import { PageHeader } from "@/components/ui";
import { InvoicesAdminClient } from "@/components/admin/InvoicesAdminClient";

export default async function AdminInvoicesPage() {
  const user = await requirePermission("invoices:read");
  const canWrite = checkUserPermission(user, "invoices:write");

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Finance & Billing"
        title="Invoice Management"
        description="Issue enrollment and monthly tuition invoices with automatic discount calculations and duplicate prevention."
      />
      <InvoicesAdminClient canWrite={canWrite} />
    </div>
  );
}
