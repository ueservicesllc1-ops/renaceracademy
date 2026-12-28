import { requirePermission } from "@/lib/auth/server-auth";
import { PageHeader } from "@/components/ui";
import { TemplatesAdminClient } from "@/components/communications/TemplatesAdminClient";

export default async function AdminTemplatesPage() {
  await requirePermission("notification_templates:manage");

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Communications"
        title="Communication Templates"
        description="Maintain Spanish and English institutional templates with validated variables and XSS-safe rendering."
      />
      <TemplatesAdminClient />
    </div>
  );
}
