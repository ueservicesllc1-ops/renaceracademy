"use client";

import React, { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Alert } from "@/components/ui/Alert";
import type { CampusMediaScope } from "@/lib/db/campus-models";
import type { ResourceVisibility } from "@/lib/db/academic-models";
import type { AcademicLevelId } from "@/lib/db/models";

interface CampusMediaUploadWidgetProps {
  scope: CampusMediaScope;
  ownerId: string;
  programId: string;
  academicLevelId?: AcademicLevelId | null;
  visibility?: ResourceVisibility;
  label?: string;
  onUploaded?: (assetId: string) => void;
}

export function CampusMediaUploadWidget({
  scope,
  ownerId,
  programId,
  academicLevelId = null,
  visibility = "enrolled_students",
  label = "Upload Private Campus Media (Backblaze B2)",
  onUploaded,
}: CampusMediaUploadWidgetProps) {
  const [title, setTitle] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!file) {
      setError("Select a file to upload.");
      return;
    }

    setUploading(true);
    setError(null);
    setStatusMsg("Streaming file securely through Renacer private media gateway...");

    try {
      const res = await fetch("/api/media/campus/upload", {
        method: "POST",
        headers: {
          "Content-Type": file.type || "application/octet-stream",
          "x-media-scope": encodeURIComponent(scope),
          "x-media-owner-id": encodeURIComponent(ownerId),
          "x-media-program-id": encodeURIComponent(programId),
          ...(academicLevelId
            ? { "x-media-level-id": encodeURIComponent(academicLevelId) }
            : {}),
          "x-media-title": encodeURIComponent(title.trim() || file.name),
          "x-media-filename": encodeURIComponent(file.name),
          "x-media-mime-type": encodeURIComponent(
            file.type || "application/octet-stream"
          ),
          "x-media-file-size": String(file.size),
          "x-media-visibility": encodeURIComponent(visibility),
        },
        body: file,
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error ?? "Private media upload failed");
      }

      const assetId: string | undefined = json.asset?.id;
      if (!assetId) {
        throw new Error("Media asset identifier was not returned");
      }

      setTitle("");
      setFile(null);
      setStatusMsg("Media uploaded and verified in private storage.");
      onUploaded?.(assetId);
    } catch (err) {
      setStatusMsg(null);
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  return (
    <form
      onSubmit={handleUpload}
      className="space-y-3 rounded-sm border border-[#E7E5E0] bg-[#FAF9F6] p-4"
    >
      <p className="text-xs font-medium uppercase tracking-wider text-[#777777]">
        {label}
      </p>
      {error && (
        <Alert variant="error" title="Upload Error">
          {error}
        </Alert>
      )}
      {statusMsg && !error && (
        <Alert variant="info" title="Status">
          {statusMsg}
        </Alert>
      )}
      <div className="grid gap-3 md:grid-cols-2">
        <Input
          placeholder="Resource or recording title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <input
          type="file"
          accept=".pdf,.jpg,.jpeg,.png,.webp,.mp3,.wav,.m4a,.mp4,.webm,.mid,.midi,.musicxml,.xml"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          className="block w-full rounded-sm border border-[#E7E5E0] bg-white px-3 py-2 text-xs text-[#171717]"
        />
      </div>
      <div className="flex items-center justify-between gap-2 text-[11px] text-[#777777]">
        <span>PDF, Sheet Music, Audio (MP3/WAV/M4A), Video (MP4/WebM), MIDI/MusicXML</span>
        <Button type="submit" size="sm" variant="gold" disabled={uploading || !file}>
          {uploading ? "Uploading..." : "Upload Securely"}
        </Button>
      </div>
    </form>
  );
}
