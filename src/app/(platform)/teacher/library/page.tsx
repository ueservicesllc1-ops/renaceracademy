"use client";

import React, { useCallback, useEffect, useState } from "react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Select } from "@/components/ui/Select";
import { Badge } from "@/components/ui/Badge";
import { Alert } from "@/components/ui/Alert";
import { CampusMediaUploadWidget } from "@/components/lms/CampusMediaUploadWidget";
import type { AuthorizedLibraryItem } from "@/lib/db/repositories/campus.repository";

const PROGRAM_OPTIONS = [
  { value: "piano", label: "Piano & Keyboard" },
  { value: "guitar", label: "Acoustic & Electric Guitar" },
  { value: "bass", label: "Electric Bass" },
  { value: "drums", label: "Drums & Percussion" },
  { value: "singing", label: "Singing & Vocal Training" },
  { value: "music_production", label: "Music Production" },
];

export default function TeacherMusicLibraryPage() {
  const [items, setItems] = useState<AuthorizedLibraryItem[]>([]);
  const [uploadProgram, setUploadProgram] = useState("piano");
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/campus/library");
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Failed to load library");
      setItems(json.items ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load");
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Faculty Digital Music Resource Library"
        description="Upload private sheet music, backing tracks, PDFs, and audio/video demonstrations for your assigned programs."
      />

      {error && (
        <Alert variant="error" title="Error">
          {error}
        </Alert>
      )}

      <Card className="p-5 space-y-3">
        <div className="max-w-xs">
          <Select
            value={uploadProgram}
            onChange={(e) => setUploadProgram(e.target.value)}
            options={PROGRAM_OPTIONS}
          />
        </div>
        <CampusMediaUploadWidget
          scope="resource_library"
          ownerId={uploadProgram}
          programId={uploadProgram}
          visibility="enrolled_students"
          label="Upload Sheet Music, Backing Track, or Study Guide to Private Library"
          onUploaded={() => load()}
        />
      </Card>

      <Card className="divide-y divide-[#E7E5E0] p-0">
        {items.length === 0 ? (
          <p className="p-5 text-sm text-[#777777]">No resources available yet.</p>
        ) : (
          items.map((item) => (
            <div
              key={`${item.source}_${item.id}`}
              className="flex flex-wrap items-center justify-between gap-2 p-4 text-sm"
            >
              <div>
                <p className="font-medium text-[#171717]">{item.title}</p>
                <p className="text-xs text-[#777777]">
                  {item.programId} &bull; {item.resourceType} &bull; {item.visibility}
                </p>
              </div>
              <Badge variant="default">{item.source}</Badge>
            </div>
          ))
        )}
      </Card>
    </div>
  );
}
