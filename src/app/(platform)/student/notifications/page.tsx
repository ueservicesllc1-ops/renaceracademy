import { requirePermission } from "@/lib/auth/server-auth";
import { PageHeader } from "@/components/ui";
import { NotificationCenterClient } from "@/components/communications/NotificationCenterClient";
import { NotificationPreferencesClient } from "@/components/communications/NotificationPreferencesClient";

export default async function StudentNotificationsPage() {
  await requirePermission("notifications:read");

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Student Communications"
        title="My Notifications"
        description="Academic evaluations, class schedules, Virtual Campus courses, and billing alerts."
      />
      <NotificationCenterClient />
      <NotificationPreferencesClient />
    </div>
  );
}
