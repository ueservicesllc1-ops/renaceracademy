"use client";

import * as React from "react";
import {
  NOTIFICATION_CATEGORIES,
  type AnnouncementDocument,
} from "@/lib/db/communications-models";
import { OFFICIAL_ROLES, type UserRole } from "@/lib/auth/roles";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  FormField,
  Input,
  LoadingState,
  Select,
  Textarea,
  useNotifications,
} from "@/components/ui";

export function AnnouncementsAdminClient({ canPublish }: { canPublish: boolean }) {
  const { notify } = useNotifications();
  const [items, setItems] = React.useState<AnnouncementDocument[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [titleEs, setTitleEs] = React.useState("");
  const [titleEn, setTitleEn] = React.useState("");
  const [bodyEs, setBodyEs] = React.useState("");
  const [bodyEn, setBodyEn] = React.useState("");
  const [category, setCategory] = React.useState("institutional");
  const [targetRole, setTargetRole] = React.useState<UserRole>("student");
  const [important, setImportant] = React.useState(false);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/communications/announcements");
      if (!res.ok) throw new Error("Failed to load announcements");
      const data = await res.json();
      setItems(data.items ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load announcements");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/admin/communications/announcements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          titleEs,
          titleEn,
          bodyEs,
          bodyEn,
          category,
          important,
          targetRoles: [targetRole],
          status: "draft",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to create announcement");
      notify({
        title: "Announcement draft saved",
        message: "Review audience targeting before publishing.",
        tone: "success",
      });
      setTitleEs("");
      setTitleEn("");
      setBodyEs("");
      setBodyEn("");
      await load();
    } catch (err) {
      notify({
        title: "Error",
        message: err instanceof Error ? err.message : "Could not save announcement",
        tone: "error",
      });
    }
  };

  const changeStatus = async (
    announcementId: string,
    status: "published" | "archived"
  ) => {
    try {
      const res = await fetch("/api/admin/communications/announcements", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ announcementId, status }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Update failed");
      notify({
        title: `Announcement ${status}`,
        message: "Status updated and recorded in audit logs.",
        tone: "success",
      });
      await load();
    } catch (err) {
      notify({
        title: "Error",
        message: err instanceof Error ? err.message : "Permission required",
        tone: "error",
      });
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <h3 className="mb-3 font-serif text-lg text-charcoal">
          Create Institutional Announcement
        </h3>
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <FormField label="Title (Spanish)" required>
              <Input value={titleEs} onChange={(e) => setTitleEs(e.target.value)} required />
            </FormField>
            <FormField label="Title (English)" required>
              <Input value={titleEn} onChange={(e) => setTitleEn(e.target.value)} required />
            </FormField>
            <FormField label="Category" required>
              <Select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                options={NOTIFICATION_CATEGORIES.map((c) => ({
                  value: c,
                  label: c.replace(/_/g, " "),
                }))}
              />
            </FormField>
            <FormField label="Target Audience Role" required>
              <Select
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value as UserRole)}
                options={OFFICIAL_ROLES.map((r) => ({
                  value: r,
                  label: r.replace(/_/g, " "),
                }))}
              />
            </FormField>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <FormField label="Body (Spanish)" required>
              <Textarea rows={3} value={bodyEs} onChange={(e) => setBodyEs(e.target.value)} required />
            </FormField>
            <FormField label="Body (English)" required>
              <Textarea rows={3} value={bodyEn} onChange={(e) => setBodyEn(e.target.value)} required />
            </FormField>
          </div>
          <label className="inline-flex items-center gap-2 text-sm text-charcoal">
            <input
              type="checkbox"
              checked={important}
              onChange={(e) => setImportant(e.target.checked)}
            />
            Mark as Important Institutional Notice
          </label>
          <div className="flex justify-end">
            <Button type="submit">Save Draft Announcement</Button>
          </div>
        </form>
      </Card>

      {loading ? (
        <LoadingState label="Loading announcements..." />
      ) : error ? (
        <ErrorState title="Could not load announcements" description={error} onRetry={load} />
      ) : items.length === 0 ? (
        <EmptyState
          title="No announcements created"
          description="Draft, scheduled, and published institutional announcements appear here."
        />
      ) : (
        <div className="space-y-3">
          {items.map((a) => (
            <Card key={a.id}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-medium text-charcoal">
                    {a.titleEn} / {a.titleEs}
                  </p>
                  <p className="text-xs text-neutral-gray">
                    Targets: {a.targetRoles.join(", ")} · Category: {a.category}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={a.status === "published" ? "success" : "default"}>
                    {a.status}
                  </Badge>
                  {canPublish && a.status !== "published" && (
                    <Button size="sm" onClick={() => changeStatus(a.id, "published")}>
                      Publish
                    </Button>
                  )}
                  {a.status === "published" && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => changeStatus(a.id, "archived")}
                    >
                      Archive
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
