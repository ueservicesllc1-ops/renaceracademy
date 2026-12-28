import { requirePermission } from "@/lib/auth/server-auth";
import { PageHeader } from "@/components/ui";
import { NotificationCenterClient } from "@/components/communications/NotificationCenterClient";

export default async function AdminNotificationsPage() {
  await requirePermission("notifications:read");

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Communications"
        title="Notification Center"
        description="Filter notifications by category or status and manage read states."
      />
      <NotificationCenterClient />
    </div>
  );
}
