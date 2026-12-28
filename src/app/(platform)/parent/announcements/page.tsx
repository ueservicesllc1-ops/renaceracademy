import { requirePermission } from "@/lib/auth/server-auth";
import { PageHeader } from "@/components/ui";
import { AnnouncementsFeedClient } from "@/components/communications/AnnouncementsFeedClient";

export default async function ParentAnnouncementsPage() {
  await requirePermission("announcements:read");

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Family Portal"
        title="Institutional Announcements"
        description="Published announcements relevant to parents and your linked children."
      />
      <AnnouncementsFeedClient />
    </div>
  );
}
