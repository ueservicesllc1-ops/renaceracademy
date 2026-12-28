import { requirePermission } from "@/lib/auth/server-auth";
import { PageHeader } from "@/components/ui";
import { FinancialSettingsClient } from "@/components/admin/FinancialSettingsClient";

export default async function AdminFinancialSettingsPage() {
  await requirePermission("finance_settings:manage");

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Finance & Billing"
        title="Financial Settings"
        description="Configure currency, invoice numbering, grace periods, and institutional Zelle instructions. Provider secrets remain in server environment variables."
      />
      <FinancialSettingsClient />
    </div>
  );
}
