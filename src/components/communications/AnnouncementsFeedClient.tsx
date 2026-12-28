"use client";

import * as React from "react";
import type { AnnouncementDocument } from "@/lib/db/communications-models";
import { Badge, Card, EmptyState, ErrorState, LoadingState } from "@/components/ui";

export function AnnouncementsFeedClient() {
  const [items, setItems] = React.useState<AnnouncementDocument[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/announcements");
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

  if (loading) return <LoadingState label="Loading institutional announcements..." />;
  if (error) return <ErrorState title="Could not load announcements" description={error} onRetry={load} />;
  if (items.length === 0) {
    return (
      <EmptyState
        title="No published announcements"
        description="Institutional notices targeted to your role or program will appear here."
      />
    );
  }

  return (
    <div className="space-y-4">
      {items.map((a) => (
        <Card key={a.id}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Badge variant={a.important ? "error" : "gold"}>
                {a.important ? "Important" : a.category.replace(/_/g, " ")}
              </Badge>
              <span className="text-xs text-neutral-gray">
                {a.publishedAt?.slice(0, 10) ?? a.createdAt.slice(0, 10)}
              </span>
            </div>
          </div>
          <h3 className="mt-2 font-serif text-xl text-charcoal">
            {a.titleEn} / {a.titleEs}
          </h3>
          <p className="mt-2 text-sm text-charcoal whitespace-pre-line">{a.bodyEn}</p>
          {a.bodyEs && a.bodyEs !== a.bodyEn && (
            <p className="mt-3 border-t border-border-gray pt-3 text-sm text-neutral-gray whitespace-pre-line">
              {a.bodyEs}
            </p>
          )}
        </Card>
      ))}
    </div>
  );
}
