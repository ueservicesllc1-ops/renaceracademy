"use client";

import * as React from "react";
import Link from "next/link";
import {
  NOTIFICATION_CATEGORIES,
  type NotificationRecordDocument,
} from "@/lib/db/communications-models";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  Select,
  useNotifications,
} from "@/components/ui";

export function NotificationCenterClient() {
  const { notify } = useNotifications();
  const [items, setItems] = React.useState<NotificationRecordDocument[]>([]);
  const [unreadCount, setUnreadCount] = React.useState(0);
  const [category, setCategory] = React.useState("");
  const [status, setStatus] = React.useState("all");
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({ status });
      if (category) qs.set("category", category);
      const res = await fetch(`/api/notifications?${qs.toString()}`);
      if (!res.ok) throw new Error("Failed to load notifications");
      const data = await res.json();
      setItems(data.items ?? []);
      setUnreadCount(data.unreadCount ?? 0);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load notifications");
    } finally {
      setLoading(false);
    }
  }, [category, status]);

  React.useEffect(() => {
    void load();
  }, [load]);

  const markRead = async (notificationId: string) => {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ notificationId }),
    });
    await load();
  };

  const markAllRead = async () => {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "mark_all_read" }),
    });
    notify({
      title: "Notifications cleared",
      message: "All unread notifications have been marked as read.",
      tone: "success",
    });
    await load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <Select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            options={[
              { value: "", label: "All categories" },
              ...NOTIFICATION_CATEGORIES.map((c) => ({
                value: c,
                label: c.replace(/_/g, " "),
              })),
            ]}
            className="w-48"
          />
          <Select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            options={[
              { value: "all", label: "All statuses" },
              { value: "unread", label: `Unread (${unreadCount})` },
              { value: "read", label: "Read" },
            ]}
            className="w-40"
          />
        </div>
        {unreadCount > 0 && (
          <Button variant="outline" size="sm" onClick={markAllRead}>
            Mark All Read ({unreadCount})
          </Button>
        )}
      </div>

      {loading ? (
        <LoadingState label="Loading notifications..." />
      ) : error ? (
        <ErrorState title="Could not load notifications" description={error} onRetry={load} />
      ) : items.length === 0 ? (
        <EmptyState
          title="No notifications"
          description="You are all caught up. Institutional, academic, class, LMS, and financial alerts will appear here."
        />
      ) : (
        <div className="space-y-3">
          {items.map((n) => (
            <Card key={n.id}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Badge variant={n.read ? "default" : "gold"}>
                      {n.category.replace(/_/g, " ")}
                    </Badge>
                    {n.priority === "urgent" || n.priority === "high" ? (
                      <Badge variant="error">{n.priority}</Badge>
                    ) : null}
                    <span className="text-xs text-neutral-gray">
                      {n.createdAt.slice(0, 10)}
                    </span>
                  </div>
                  <h3 className="font-medium text-charcoal">{n.title}</h3>
                  <p className="text-sm text-neutral-gray">{n.message}</p>
                </div>
                <div className="flex items-center gap-2">
                  {n.actionUrl && (
                    <Link
                      href={n.actionUrl}
                      className="text-xs font-medium text-gold-700 hover:underline"
                    >
                      Open →
                    </Link>
                  )}
                  {!n.read && (
                    <Button size="sm" variant="outline" onClick={() => markRead(n.id)}>
                      Mark Read
                    </Button>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
