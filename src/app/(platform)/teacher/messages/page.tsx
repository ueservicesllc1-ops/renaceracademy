import { requirePermission } from "@/lib/auth/server-auth";
import { PageHeader } from "@/components/ui";
import { MessagingInboxClient } from "@/components/communications/MessagingInboxClient";

export default async function TeacherMessagesPage() {
  const user = await requirePermission("conversations:read");

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Faculty Communications"
        title="My Messages"
        description="Direct conversations with your assigned students, their linked parents, and administration."
      />
      <MessagingInboxClient
        currentUserUid={user.uid}
        portalHint="Teachers may message assigned students, their linked parents, or academy administration."
      />
    </div>
  );
}
