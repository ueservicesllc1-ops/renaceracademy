import Link from "next/link";
import { requirePermission } from "@/lib/auth/server-auth";
import { getServerEmailEnv, getServerSmsEnv } from "@/lib/env";
import { listAnnouncements } from "@/lib/db/repositories/communications.repository";
import { listUserNotificationsPaginated } from "@/lib/db/repositories/notifications.repository";
import { Badge, Card, PageHeader, StatCard } from "@/components/ui";

export default async function AdminCommunicationsOverviewPage() {
  const user = await requirePermission("notifications:read");
  const [notifData, announcements] = await Promise.all([
    listUserNotificationsPaginated({ recipientUid: user.uid, limit: 10 }),
    listAnnouncements({ limit: 50 }).catch(() => []),
  ]);
  const email = getServerEmailEnv();
  const sms = getServerSmsEnv();

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Communications"
        title="Institutional Communications Hub"
        description="Manage notifications, targeted announcements, bilingual templates, and delivery channels."
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Unread Notifications"
          value={String(notifData.unreadCount)}
          helper="Personal admin inbox"
          accent
        />
        <StatCard
          label="Published Announcements"
          value={String(announcements.filter((a) => a.status === "published").length)}
          helper={`${announcements.length} total announcements`}
        />
        <StatCard
          label="Email Provider"
          value={email.configured ? "Configured" : "Pending"}
          helper="Resend server-side adapter"
        />
        <StatCard
          label="SMS Provider"
          value={sms.configured ? "Enabled" : "Disabled"}
          helper="Optional Twilio adapter"
        />
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {[
          {
            title: "Notification Center",
            desc: "Review unread alerts across academic, class, LMS, and financial categories.",
            href: "/admin/communications/notifications",
            badge: `${notifData.unreadCount} unread`,
          },
          {
            title: "Institutional Announcements",
            desc: "Create, target by role/program, schedule, and publish bilingual notices.",
            href: "/admin/communications/announcements",
            badge: "Audience-Targeted",
          },
          {
            title: "Templates & Delivery History",
            desc: "Manage validated ES/EN templates and inspect external email/SMS delivery logs.",
            href: "/admin/communications/templates",
            badge: "ES / EN",
          },
        ].map((card) => (
          <Card key={card.href}>
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-lg text-charcoal">{card.title}</h3>
              <Badge variant="gold">{card.badge}</Badge>
            </div>
            <p className="mt-2 text-sm text-neutral-gray">{card.desc}</p>
            <Link
              href={card.href}
              className="mt-4 inline-block text-xs font-medium text-gold-700 hover:underline"
            >
              Open Module →
            </Link>
          </Card>
        ))}
      </div>
    </div>
  );
}
