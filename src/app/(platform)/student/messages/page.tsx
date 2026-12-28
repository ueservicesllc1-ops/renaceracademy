import { requirePermission } from "@/lib/auth/server-auth";
import { PageHeader } from "@/components/ui";
import { MessagingInboxClient } from "@/components/communications/MessagingInboxClient";

export default async function StudentMessagesPage() {
  const user = await requirePermission("conversations:read");

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Student Communications"
        title="My Messages"
        description="Communicate directly with your assigned teachers and institutional administration."
      />
      <MessagingInboxClient
        currentUserUid={user.uid}
        portalHint="Students may message only their assigned teachers or institutional administration."
      />
    </div>
  );
}
