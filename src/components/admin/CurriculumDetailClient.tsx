"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import type {
  CurriculumDocument,
  CurriculumVersionDocument,
} from "@/lib/db/academic-models";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardHeader,
  CardTitle,
  ConfirmDialog,
  ErrorState,
  FormField,
  Input,
  LoadingState,
  Table,
  Textarea,
  useNotifications,
  type TableColumn,
} from "@/components/ui";

export function CurriculumDetailClient({
  curriculumId,
  canWrite,
  canPublish,
}: {
  curriculumId: string;
  canWrite: boolean;
  canPublish: boolean;
}) {
  const { notify } = useNotifications();
  const [curriculum, setCurriculum] = React.useState<CurriculumDocument | null>(
    null
  );
  const [versions, setVersions] = React.useState<CurriculumVersionDocument[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [title, setTitle] = React.useState("");
  const [evaluationCriteria, setEvaluationCriteria] = React.useState("");
  const [changeSummary, setChangeSummary] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [confirmAction, setConfirmAction] = React.useState<
    "publish" | "archive" | null
  >(null);

  const loadData = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/curriculum/${curriculumId}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load curriculum");
      setCurriculum(data.curriculum);
      setVersions(data.versions ?? []);
      setTitle(data.curriculum.title);
      setEvaluationCriteria(data.curriculum.evaluationCriteria ?? "");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load curriculum");
    } finally {
      setLoading(false);
    }
  }, [curriculumId]);

  React.useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSaveDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/curriculum/${curriculumId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, evaluationCriteria }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Update failed");
      setCurriculum(data.curriculum);
      notify({
        tone: "success",
        title: "Working curriculum saved",
        message: "Published snapshots remain immutable until you publish a new version.",
      });
    } catch (err) {
      notify({
        tone: "error",
        title: "Save failed",
        message: err instanceof Error ? err.message : "Error",
      });
    } finally {
      setSaving(false);
    }
  };

  const handlePublishOrArchive = async () => {
    if (!confirmAction) return;
    try {
      const res = await fetch(`/api/admin/curriculum/${curriculumId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: confirmAction,
          changeSummary:
            changeSummary.trim() ||
            (confirmAction === "publish"
              ? "Published official curriculum version"
              : "Archived curriculum"),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Operation failed");
      notify({
        tone: "success",
        title:
          confirmAction === "publish"
            ? `Published version v${data.curriculum.currentVersionNumber}`
            : "Curriculum archived",
      });
      setChangeSummary("");
      loadData();
    } catch (err) {
      notify({
        tone: "error",
        title: "Operation failed",
        message: err instanceof Error ? err.message : "Error",
      });
    }
  };

  if (loading) {
    return (
      <Card padding="lg">
        <LoadingState variant="skeleton" label="Loading curriculum..." />
      </Card>
    );
  }
  if (error || !curriculum) {
    return (
      <ErrorState
        title="Unable to load curriculum"
        description={error ?? "Curriculum not found."}
        onRetry={loadData}
      />
    );
  }

  const versionCols: TableColumn<CurriculumVersionDocument>[] = [
    {
      key: "version",
      header: "Version",
      render: (r) => <Badge variant="gold">v{r.versionNumber}</Badge>,
    },
    { key: "summary", header: "Change Summary", render: (r) => <span>{r.changeSummary}</span> },
    { key: "publisher", header: "Published By", render: (r) => <span className="text-xs text-neutral-gray">{r.publishedByUid}</span> },
    {
      key: "date",
      header: "Published At",
      align: "right",
      render: (r) => (
        <span className="text-xs text-neutral-gray">
          {new Date(r.publishedAt).toLocaleString()}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-eyebrow text-gold mb-1">
            {curriculum.code} · {curriculum.programId} · {curriculum.academicLevelId}
          </p>
          <h1 className="font-display text-3xl font-medium text-charcoal">
            {curriculum.title}
          </h1>
          <div className="mt-2 flex gap-2">
            <Badge variant={curriculum.status === "published" ? "success" : "gold"}>
              {curriculum.status}
            </Badge>
            <Badge variant="default">
              Current Version: v{curriculum.currentVersionNumber}
            </Badge>
          </div>
        </div>
        <Link
          href="/admin/curriculum"
          className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-charcoal hover:text-gold"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Curricula</span>
        </Link>
      </div>

      <Alert variant="info">
        Publishing creates an immutable snapshot in <code>curriculumVersions</code>.
        Historical student records referencing earlier versions are never
        silently overwritten.
      </Alert>

      <Card padding="lg">
        <CardHeader>
          <CardTitle>Working Curriculum Details</CardTitle>
        </CardHeader>
        <form onSubmit={handleSaveDraft} className="space-y-4">
          <FormField label="Title" htmlFor="cd-title">
            <Input
              id="cd-title"
              disabled={!canWrite || curriculum.status === "archived"}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </FormField>
          <FormField label="Evaluation Criteria" htmlFor="cd-eval">
            <Textarea
              id="cd-eval"
              rows={3}
              disabled={!canWrite || curriculum.status === "archived"}
              value={evaluationCriteria}
              onChange={(e) => setEvaluationCriteria(e.target.value)}
            />
          </FormField>
          {canWrite && curriculum.status !== "archived" && (
            <Button type="submit" variant="primary" size="md" isLoading={saving}>
              Save Working Draft
            </Button>
          )}
        </form>
      </Card>

      {canPublish && curriculum.status !== "archived" && (
        <Card variant="ivory" padding="md">
          <CardHeader>
            <CardTitle>Version Publishing & Archival</CardTitle>
          </CardHeader>
          <div className="space-y-4">
            <FormField
              label="Version Change Summary"
              htmlFor="cd-summary"
              hint="Recorded permanently on the published snapshot and audit log."
            >
              <Input
                id="cd-summary"
                placeholder="e.g., Added Sight-Reading Unit 2 and updated rubric"
                value={changeSummary}
                onChange={(e) => setChangeSummary(e.target.value)}
              />
            </FormField>
            <div className="flex flex-wrap gap-3">
              <Button
                variant="gold"
                size="md"
                onClick={() => setConfirmAction("publish")}
              >
                Publish New Immutable Version (v{curriculum.currentVersionNumber + 1})
              </Button>
              <Button
                variant="outline"
                size="md"
                onClick={() => setConfirmAction("archive")}
              >
                Archive Curriculum
              </Button>
            </div>
          </div>
        </Card>
      )}

      <Card padding="md">
        <CardHeader>
          <CardTitle>Immutable Version History</CardTitle>
        </CardHeader>
        {versions.length === 0 ? (
          <p className="text-sm text-neutral-gray">
            No published versions yet. Publish this curriculum to create v1.
          </p>
        ) : (
          <Table
            columns={versionCols}
            data={versions}
            keyExtractor={(r) => r.id}
            caption="Published curriculum versions"
          />
        )}
      </Card>

      <ConfirmDialog
        open={Boolean(confirmAction)}
        onClose={() => setConfirmAction(null)}
        onConfirm={handlePublishOrArchive}
        title={
          confirmAction === "publish"
            ? `Publish version v${curriculum.currentVersionNumber + 1}?`
            : "Archive this curriculum?"
        }
        description={
          confirmAction === "publish"
            ? "An immutable snapshot will be written to curriculumVersions and logged in auditLogs."
            : "Archived curricula become read-only while preserving all published version history."
        }
        destructive={confirmAction === "archive"}
      />
    </div>
  );
}
