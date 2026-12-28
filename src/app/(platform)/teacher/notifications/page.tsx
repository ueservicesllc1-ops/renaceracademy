import { requirePermission } from "@/lib/auth/server-auth";
import { PageHeader } from "@/components/ui";
import { NotificationCenterClient } from "@/components/communications/NotificationCenterClient";
import { NotificationPreferencesClient } from "@/components/communications/NotificationPreferencesClient";

export default async function TeacherNotificationsPage() {
  await requirePermission("notifications:read");

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Faculty Communications"
        title="My Notifications"
        description="Class schedules, student submissions, evaluations, and institutional alerts."
      />
      <NotificationCenterClient />
      <NotificationPreferencesClient />
    </div>
  );
}
