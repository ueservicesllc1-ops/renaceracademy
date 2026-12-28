import { requirePermission } from "@/lib/auth/server-auth";
import { PageHeader } from "@/components/ui";
import { MessagingInboxClient } from "@/components/communications/MessagingInboxClient";

export default async function ParentMessagesPage() {
  const user = await requirePermission("conversations:read");

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Family Portal"
        title="Family Messages"
        description="Authorized conversations with your linked children's teachers and academy administration."
      />
      <MessagingInboxClient
        currentUserUid={user.uid}
        portalHint="Parents may message only teachers of their linked children or academy administration."
      />
    </div>
  );
}
