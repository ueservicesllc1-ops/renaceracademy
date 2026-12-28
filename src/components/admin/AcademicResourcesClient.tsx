"use client";

import * as React from "react";
import { Plus, Shield } from "lucide-react";
import type {
  AcademicResourceDocument,
  ResourceType,
  ResourceVisibility,
} from "@/lib/db/academic-models";
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  FormField,
  Input,
  LoadingState,
  Modal,
  Select,
  Table,
  Textarea,
  useNotifications,
  type TableColumn,
} from "@/components/ui";

export function AcademicResourcesClient({ canWrite }: { canWrite: boolean }) {
  const { notify } = useNotifications();
  const [items, setItems] = React.useState<AcademicResourceDocument[]>([]);
  const [storageConfigured, setStorageConfigured] = React.useState(false);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [createOpen, setCreateOpen] = React.useState(false);
  const [title, setTitle] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [resourceType, setResourceType] = React.useState<ResourceType>("sheet_music");
  const [programId, setProgramId] = React.useState("piano");
  const [levelId, setLevelId] = React.useState("beginner");
  const [language, setLanguage] = React.useState<"es" | "en" | "bilingual">("es");
  const [visibility, setVisibility] =
    React.useState<ResourceVisibility>("enrolled_students");
  const [storageProvider, setStorageProvider] = React.useState<
    "backblaze_b2" | "external_link"
  >("backblaze_b2");
  const [externalUrl, setExternalUrl] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  const loadResources = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/academic-resources");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load resources");
      setItems(data.items ?? []);
      setStorageConfigured(Boolean(data.storageConfigured));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load resources");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadResources();
  }, [loadResources]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/academic-resources", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          description,
          resourceType,
          programId,
          academicLevelId: levelId,
          language,
          visibility,
          storageProvider,
          externalUrl: storageProvider === "external_link" ? externalUrl : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Creation failed");
      notify({
        tone: "success",
        title: "Resource metadata cataloged",
        message: "Storage reference registered under server-controlled access.",
      });
      setCreateOpen(false);
      setTitle("");
      setDescription("");
      setExternalUrl("");
      loadResources();
    } catch (err) {
      notify({
        tone: "error",
        title: "Creation failed",
        message: err instanceof Error ? err.message : "Error",
      });
    } finally {
      setSaving(false);
    }
  };

  const columns: TableColumn<AcademicResourceDocument>[] = [
    {
      key: "title",
      header: "Resource",
      render: (r) => (
        <div>
          <p className="font-medium text-charcoal">{r.title}</p>
          <p className="text-xs text-neutral-gray">
            {r.storageProvider === "backblaze_b2"
              ? `B2 Key: ${r.storageKey ?? "pending"}`
              : r.externalUrl}
          </p>
        </div>
      ),
    },
    { key: "type", header: "Type", render: (r) => <Badge variant="gold">{r.resourceType}</Badge> },
    {
      key: "scope",
      header: "Program & Level",
      render: (r) => (
        <span className="text-xs text-charcoal">
          {r.programId} · {r.academicLevelId}
        </span>
      ),
    },
    {
      key: "visibility",
      header: "Visibility",
      render: (r) => <Badge variant="dark">{r.visibility}</Badge>,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-eyebrow text-gold mb-1">Academic Management</p>
          <h1 className="font-display text-3xl font-medium text-charcoal">
            Academic Resource Library
          </h1>
          <p className="mt-1 text-sm text-neutral-gray">
            Manage sheet music, PDFs, audio, video lessons, and secure Backblaze B2 references.
          </p>
        </div>
        {canWrite && (
          <Button
            variant="primary"
            size="md"
            leftIcon={<Plus className="h-4 w-4" />}
            onClick={() => setCreateOpen(true)}
          >
            Catalog Resource
          </Button>
        )}
      </div>

      <Alert
        variant={storageConfigured ? "info" : "warning"}
        title={
          storageConfigured
            ? "Backblaze B2 Storage Abstraction Configured (Server-Only)"
            : "Backblaze B2 Credentials Not Configured"
        }
      >
        <span className="inline-flex items-center gap-1.5">
          <Shield className="h-3.5 w-3.5 shrink-0" />
          Private academic resources are never served via public URLs. Access is
          authorized server-side via <code>/api/academic-resources/[id]/access</code>{" "}
          using temporary SigV4 signed URLs. Direct browser binary upload pipeline
          will be completed in a subsequent media-upload phase.
        </span>
      </Alert>

      {loading ? (
        <Card padding="lg">
          <LoadingState variant="skeleton" label="Loading academic resources..." />
        </Card>
      ) : error ? (
        <ErrorState
          title="Unable to load resources"
          description={error}
          onRetry={loadResources}
        />
      ) : items.length === 0 ? (
        <EmptyState
          title="No academic resources cataloged yet"
          description="Catalog sheet music, PDFs, audio tracks, video lessons, or verified educational links."
        />
      ) : (
        <Table
          columns={columns}
          data={items}
          keyExtractor={(r) => r.id}
          caption="Academic resource catalog"
        />
      )}

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Catalog Academic Resource"
        size="lg"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <FormField label="Resource Title" htmlFor="rs-title" required>
            <Input
              id="rs-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </FormField>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <FormField label="Resource Type" htmlFor="rs-type">
              <Select
                id="rs-type"
                value={resourceType}
                onChange={(e) => setResourceType(e.target.value as ResourceType)}
                options={[
                  { value: "pdf", label: "PDF Document" },
                  { value: "sheet_music", label: "Sheet Music" },
                  { value: "audio", label: "Audio File" },
                  { value: "video", label: "Video Lesson" },
                  { value: "image", label: "Image / Diagram" },
                  { value: "exercise", label: "Exercise Document" },
                  { value: "reference", label: "Reference Material" },
                  { value: "external_link", label: "External Educational Link" },
                ]}
              />
            </FormField>
            <FormField label="Program" htmlFor="rs-prog">
              <Select
                id="rs-prog"
                value={programId}
                onChange={(e) => setProgramId(e.target.value)}
                options={[
                  { value: "piano", label: "Piano" },
                  { value: "guitar", label: "Guitar" },
                  { value: "bass", label: "Bass" },
                  { value: "drums", label: "Drums" },
                  { value: "singing", label: "Singing" },
                  { value: "music-production", label: "Music Production" },
                ]}
              />
            </FormField>
            <FormField label="Academic Level" htmlFor="rs-lvl">
              <Select
                id="rs-lvl"
                value={levelId}
                onChange={(e) => setLevelId(e.target.value)}
                options={[
                  { value: "initiation", label: "Initiation" },
                  { value: "beginner", label: "Beginner" },
                  { value: "intermediate", label: "Intermediate" },
                  { value: "advanced", label: "Advanced" },
                  { value: "specialization", label: "Specialization" },
                ]}
              />
            </FormField>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <FormField label="Language" htmlFor="rs-lang">
              <Select
                id="rs-lang"
                value={language}
                onChange={(e) =>
                  setLanguage(e.target.value as "es" | "en" | "bilingual")
                }
                options={[
                  { value: "es", label: "Español" },
                  { value: "en", label: "English" },
                  { value: "bilingual", label: "Bilingual" },
                ]}
              />
            </FormField>
            <FormField label="Visibility Policy" htmlFor="rs-vis">
              <Select
                id="rs-vis"
                value={visibility}
                onChange={(e) =>
                  setVisibility(e.target.value as ResourceVisibility)
                }
                options={[
                  { value: "public", label: "Public" },
                  { value: "authenticated_students", label: "Authenticated Students" },
                  { value: "enrolled_students", label: "Enrolled Students" },
                  { value: "assigned_teachers", label: "Assigned Teachers" },
                  { value: "administrators", label: "Administrators Only" },
                ]}
              />
            </FormField>
            <FormField label="Storage Provider" htmlFor="rs-prov">
              <Select
                id="rs-prov"
                value={storageProvider}
                onChange={(e) =>
                  setStorageProvider(
                    e.target.value as "backblaze_b2" | "external_link"
                  )
                }
                options={[
                  { value: "backblaze_b2", label: "Backblaze B2 (Private Key)" },
                  { value: "external_link", label: "External HTTPS Link" },
                ]}
              />
            </FormField>
          </div>
          {storageProvider === "external_link" && (
            <FormField label="External HTTPS URL" htmlFor="rs-url" required>
              <Input
                id="rs-url"
                type="url"
                placeholder="https://..."
                value={externalUrl}
                onChange={(e) => setExternalUrl(e.target.value)}
              />
            </FormField>
          )}
          <FormField label="Description" htmlFor="rs-desc">
            <Textarea
              id="rs-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={saving}>
              Catalog Resource
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
