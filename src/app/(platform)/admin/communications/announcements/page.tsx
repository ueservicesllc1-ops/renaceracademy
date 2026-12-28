import { checkUserPermission, requirePermission } from "@/lib/auth/server-auth";
import { PageHeader } from "@/components/ui";
import { AnnouncementsAdminClient } from "@/components/communications/AnnouncementsAdminClient";

export default async function AdminAnnouncementsPage() {
  const user = await requirePermission("announcements:manage");
  const canPublish = checkUserPermission(user, "announcements:publish");

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Communications"
        title="Institutional Announcements"
        description="Create, target by role/program/class, schedule, publish, and archive official bilingual notices."
      />
      <AnnouncementsAdminClient canPublish={canPublish} />
    </div>
  );
}
