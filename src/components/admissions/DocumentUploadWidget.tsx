"use client";

import React, { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { Alert } from "@/components/ui/Alert";
import type { AdmissionDocumentType } from "@/lib/db/admissions-lifecycle-models";

interface DocumentUploadWidgetProps {
  applicationId: string;
  studentId?: string | null;
  replacesDocumentId?: string | null;
  defaultDocumentType?: AdmissionDocumentType;
  onUploaded?: () => void;
}

const DOC_TYPE_OPTIONS: Array<{ value: AdmissionDocumentType; label: string }> = [
  { value: "identity_document", label: "Identity Document (PDF/Image)" },
  { value: "guardian_authorization", label: "Guardian Authorization (PDF/Image)" },
  { value: "music_certificate", label: "Musical Certificate (PDF/Image)" },
  { value: "audition_recording", label: "Audition Recording (MP3/WAV/M4A/MP4/WebM)" },
  { value: "additional_requested", label: "Additional Requested Document" },
];

export function DocumentUploadWidget({
  applicationId,
  studentId = null,
  replacesDocumentId = null,
  defaultDocumentType = "additional_requested",
  onUploaded,
}: DocumentUploadWidgetProps) {
  const [documentType, setDocumentType] =
    useState<AdmissionDocumentType>(defaultDocumentType);
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!file) {
      setError("Please select a file to upload.");
      return;
    }

    setUploading(true);
    setError(null);
    setStatusMessage("Streaming document securely through private storage gateway...");

    try {
      const res = await fetch("/api/media/admissions/upload", {
        method: "POST",
        headers: {
          "Content-Type": file.type || "application/octet-stream",
          "x-doc-application-id": encodeURIComponent(applicationId),
          ...(studentId ? { "x-doc-student-id": encodeURIComponent(studentId) } : {}),
          "x-doc-type": encodeURIComponent(documentType),
          "x-doc-filename": encodeURIComponent(file.name),
          "x-doc-mime-type": encodeURIComponent(
            file.type || "application/octet-stream"
          ),
          "x-doc-file-size": String(file.size),
          ...(replacesDocumentId
            ? { "x-doc-replaces-id": encodeURIComponent(replacesDocumentId) }
            : {}),
        },
        body: file,
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(
          data.error ?? "Could not upload and verify document in private storage"
        );
      }

      setFile(null);
      setStatusMessage(
        "File uploaded and verified in private storage. Pending administrative review."
      );
      onUploaded?.();
    } catch (err) {
      setStatusMessage(null);
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  return (
    <form onSubmit={handleUpload} className="space-y-3 rounded-sm border border-[#E7E5E0] bg-[#FAF9F6] p-4">
      <div className="text-xs font-medium uppercase tracking-wider text-[#777777]">
        {replacesDocumentId
          ? "Upload Replacement Document (Private Storage)"
          : "Secure Private Document Upload"}
      </div>

      {error && (
        <Alert variant="error" title="Upload Failed">
          {error}
        </Alert>
      )}
      {statusMessage && !error && (
        <Alert variant="info" title="Upload Status">
          {statusMessage}
        </Alert>
      )}

      <div className="grid gap-3 md:grid-cols-2">
        <Select
          value={documentType}
          onChange={(e) => setDocumentType(e.target.value as AdmissionDocumentType)}
          options={DOC_TYPE_OPTIONS}
        />
        <input
          type="file"
          accept=".pdf,.jpg,.jpeg,.png,.webp,.mp3,.wav,.m4a,.mp4,.webm"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          className="block w-full rounded-sm border border-[#E7E5E0] bg-white px-3 py-2 text-xs text-[#171717]"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#777777]">
        <span>
          Allowed: PDF, JPEG, PNG, WebP (max 10 MB) &bull; MP3, WAV, M4A, MP4, WebM (max 25 MB)
        </span>
        <Button type="submit" size="sm" variant="gold" disabled={uploading || !file}>
          {uploading ? "Uploading..." : "Upload Securely"}
        </Button>
      </div>
    </form>
  );
}
