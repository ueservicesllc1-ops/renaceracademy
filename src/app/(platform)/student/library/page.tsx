"use client";

import React, { useCallback, useEffect, useState } from "react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Alert } from "@/components/ui/Alert";
import { EmptyState } from "@/components/ui/EmptyState";
import { MusicCampusPlayer } from "@/components/lms/MusicCampusPlayer";
import type { AuthorizedLibraryItem } from "@/lib/db/repositories/campus.repository";

const TYPE_OPTIONS = [
  { value: "", label: "All Resource Types" },
  { value: "sheet_music", label: "Sheet Music" },
  { value: "pdf", label: "PDF Guides" },
  { value: "audio", label: "Audio & Backing Tracks" },
  { value: "video", label: "Video Demonstrations" },
  { value: "exercise", label: "Exercises" },
];

export default function StudentMusicLibraryPage() {
  const [items, setItems] = useState<AuthorizedLibraryItem[]>([]);
  const [search, setSearch] = useState("");
  const [resourceType, setResourceType] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<{
    title: string;
    url: string;
    kind: "audio" | "video";
  } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const sp = new URLSearchParams();
      if (search.trim()) sp.set("search", search.trim());
      if (resourceType) sp.set("resourceType", resourceType);
      const res = await fetch(`/api/campus/library?${sp.toString()}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Failed to load music library");
      setItems(json.items ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load");
    } finally {
      setLoading(false);
    }
  }, [search, resourceType]);

  useEffect(() => {
    load();
  }, [load]);

  async function openItem(item: AuthorizedLibraryItem) {
    setError(null);
    if (item.externalUrl) {
      window.open(item.externalUrl, "_blank", "noopener,noreferrer");
      return;
    }
    if (item.source === "media_asset") {
      const res = await fetch(
        `/api/campus/media/signed-url?mediaAssetId=${encodeURIComponent(item.id)}`
      );
      const json = await res.json();
      if (!res.ok || !json.url) {
        setError(json.error ?? "Signed media access is currently unavailable");
        return;
      }
      if (item.mimeType?.startsWith("audio/") || item.mimeType?.startsWith("video/")) {
        setPreview({
          title: item.title,
          url: json.url,
          kind: item.mimeType.startsWith("video/") ? "video" : "audio",
        });
      } else {
        window.open(json.url, "_blank", "noopener,noreferrer");
      }
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Digital Music Resource Library"
        description="Authorized sheet music, PDFs, backing tracks, audio exercises, and video lessons for your enrolled programs."
      />

      {error && (
        <Alert variant="error" title="Error">
          {error}
        </Alert>
      )}

      {preview && (
        <div className="space-y-2">
          <MusicCampusPlayer
            title={preview.title}
            mediaUrl={preview.url}
            mediaKind={preview.kind}
          />
          <Button size="sm" variant="ghost" onClick={() => setPreview(null)}>
            Close Player
          </Button>
        </div>
      )}

      <Card className="p-4">
        <div className="grid gap-3 md:grid-cols-3">
          <Input
            placeholder="Search sheet music, tracks, or PDFs..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <Select
            value={resourceType}
            onChange={(e) => setResourceType(e.target.value)}
            options={TYPE_OPTIONS}
          />
          <Button size="sm" variant="secondary" onClick={load}>
            Filter Library
          </Button>
        </div>
      </Card>

      {loading ? (
        <Card className="p-6 text-sm text-[#777777]">Loading resources...</Card>
      ) : items.length === 0 ? (
        <EmptyState
          title="No music resources match your filter"
          description="Published sheet music, backing tracks, and study materials for your enrolled programs will appear here."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {items.map((item) => (
            <Card key={`${item.source}_${item.id}`} className="p-4 flex items-center justify-between gap-3">
              <div className="space-y-1">
                <p className="text-sm font-medium text-[#171717]">{item.title}</p>
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#777777]">
                  <Badge variant="default">{item.resourceType.replace(/_/g, " ")}</Badge>
                  <span className="capitalize">{item.programId.replace(/_/g, " ")}</span>
                </div>
              </div>
              <Button size="sm" variant="gold" onClick={() => openItem(item)}>
                {item.mimeType?.startsWith("audio/") || item.mimeType?.startsWith("video/")
                  ? "Play"
                  : "Open"}
              </Button>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
