import { requirePermission } from "@/lib/auth/server-auth";
import { PageHeader } from "@/components/ui";
import { AnnouncementsFeedClient } from "@/components/communications/AnnouncementsFeedClient";

export default async function TeacherAnnouncementsPage() {
  await requirePermission("announcements:read");

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Faculty Communications"
        title="Institutional Announcements"
        description="Published notices targeted to faculty and your assigned programs."
      />
      <AnnouncementsFeedClient />
    </div>
  );
}
