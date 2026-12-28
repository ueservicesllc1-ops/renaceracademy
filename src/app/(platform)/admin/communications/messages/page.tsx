import { requirePermission } from "@/lib/auth/server-auth";
import { PageHeader } from "@/components/ui";
import { MessagingInboxClient } from "@/components/communications/MessagingInboxClient";

export default async function AdminMessagesPage() {
  const user = await requirePermission("conversations:read");

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Communications"
        title="Institutional Messaging Inbox"
        description="Permission-controlled internal messaging across faculty, students, families, and administration."
      />
      <MessagingInboxClient
        currentUserUid={user.uid}
        portalHint="Administrators may initiate authorized institutional conversations."
      />
    </div>
  );
}
