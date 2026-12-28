import { requirePermission } from "@/lib/auth/server-auth";
import { PageHeader } from "@/components/ui";
import { NotificationPreferencesClient } from "@/components/communications/NotificationPreferencesClient";

export default async function AdminCommunicationsSettingsPage() {
  await requirePermission("notifications:read");

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Communications"
        title="Notification Settings & Preferences"
        description="Configure your personal category preferences, email/SMS channels, and preferred communication language."
      />
      <NotificationPreferencesClient />
    </div>
  );
}
