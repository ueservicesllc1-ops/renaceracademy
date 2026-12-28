import { requirePermission } from "@/lib/auth/server-auth";
import { PageHeader } from "@/components/ui";
import { NotificationCenterClient } from "@/components/communications/NotificationCenterClient";
import { NotificationPreferencesClient } from "@/components/communications/NotificationPreferencesClient";

export default async function ParentNotificationsPage() {
  await requirePermission("notifications:read");

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Family Portal"
        title="Family Notifications"
        description="Notifications and preferences for your authorized family account."
      />
      <NotificationCenterClient />
      <NotificationPreferencesClient />
    </div>
  );
}
