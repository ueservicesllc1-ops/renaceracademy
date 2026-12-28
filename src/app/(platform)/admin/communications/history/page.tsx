import { requirePermission } from "@/lib/auth/server-auth";
import { getServerEmailEnv, getServerSmsEnv } from "@/lib/env";
import { listNotificationDeliveryEvents } from "@/lib/db/repositories/notifications.repository";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui";

export default async function AdminCommunicationsHistoryPage() {
  await requirePermission("notifications:manage");
  const events = await listNotificationDeliveryEvents(100);
  const email = getServerEmailEnv();
  const sms = getServerSmsEnv();

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Communications"
        title="Delivery History & Provider Status"
        description="Inspect external email and SMS delivery attempts, failures, and server provider readiness."
      />

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <div className="flex items-center justify-between">
            <h3 className="font-serif text-base text-charcoal">Email Adapter (Resend)</h3>
            <Badge variant={email.configured ? "success" : "warning"}>
              {email.configured ? "Configured" : "Not Configured"}
            </Badge>
          </div>
          <p className="mt-1 text-xs text-neutral-gray">
            Credentials remain strictly in server environment variables (`EMAIL_PROVIDER_API_KEY`, `EMAIL_FROM_ADDRESS`).
          </p>
        </Card>
        <Card>
          <div className="flex items-center justify-between">
            <h3 className="font-serif text-base text-charcoal">SMS Adapter (Twilio)</h3>
            <Badge variant={sms.configured ? "success" : "default"}>
              {sms.configured ? "Enabled" : "Disabled"}
            </Badge>
          </div>
          <p className="mt-1 text-xs text-neutral-gray">
            Remains disabled unless `SMS_NOTIFICATIONS_ENABLED=true` and server credentials are configured.
          </p>
        </Card>
      </div>

      <Card>
        <h3 className="mb-3 font-serif text-lg text-charcoal">
          Delivery Events ({events.length})
        </h3>
        {events.length === 0 ? (
          <EmptyState
            title="No external delivery events recorded"
            description="Email and SMS delivery attempts will be logged here once dispatched."
          />
        ) : (
          <div className="space-y-2 text-sm">
            {events.map((e) => (
              <div
                key={e.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded border border-border-gray p-3"
              >
                <div>
                  <p className="font-medium text-charcoal">
                    {e.channel.toUpperCase()} → {e.recipientUid}
                  </p>
                  <p className="text-xs text-neutral-gray">
                    {e.lastError ?? e.providerMessageId ?? e.idempotencyKey}
                  </p>
                </div>
                <Badge variant={e.status === "sent" || e.status === "delivered" ? "success" : "warning"}>
                  {e.status.replace(/_/g, " ")}
                </Badge>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
