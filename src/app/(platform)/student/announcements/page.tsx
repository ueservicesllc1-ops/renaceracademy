import { requirePermission } from "@/lib/auth/server-auth";
import { PageHeader } from "@/components/ui";
import { AnnouncementsFeedClient } from "@/components/communications/AnnouncementsFeedClient";

export default async function StudentAnnouncementsPage() {
  await requirePermission("announcements:read");

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Student Communications"
        title="Institutional Announcements"
        description="Official notices relevant to your enrolled program and class groups."
      />
      <AnnouncementsFeedClient />
    </div>
  );
}
