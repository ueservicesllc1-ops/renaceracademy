"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import type { SubjectDocument } from "@/lib/db/academic-models";
import {
  Badge,
  Button,
  Card,
  CardHeader,
  CardTitle,
  Checkbox,
  ErrorState,
  FormField,
  Input,
  LoadingState,
  Select,
  Textarea,
  useNotifications,
} from "@/components/ui";

export function SubjectDetailClient({
  subjectId,
  canWrite,
}: {
  subjectId: string;
  canWrite: boolean;
}) {
  const { notify } = useNotifications();
  const [subject, setSubject] = React.useState<SubjectDocument | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [nameEs, setNameEs] = React.useState("");
  const [nameEn, setNameEn] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [isTransversalTheory, setIsTransversalTheory] = React.useState(false);
  const [status, setStatus] = React.useState<"active" | "inactive">("active");
  const [saving, setSaving] = React.useState(false);

  const loadSubject = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/subjects/${subjectId}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Subject not found");
      const s: SubjectDocument = data.subject;
      setSubject(s);
      setNameEs(s.name.es);
      setNameEn(s.name.en);
      setDescription(s.description);
      setIsTransversalTheory(s.isTransversalTheory);
      setStatus(s.status);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load subject");
    } finally {
      setLoading(false);
    }
  }, [subjectId]);

  React.useEffect(() => {
    loadSubject();
  }, [loadSubject]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/subjects/${subjectId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nameEs,
          nameEn,
          description,
          isTransversalTheory,
          status,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Update failed");
      setSubject(data.subject);
      notify({ tone: "success", title: "Subject updated" });
    } catch (err) {
      notify({
        tone: "error",
        title: "Update failed",
        message: err instanceof Error ? err.message : "Error",
      });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <Card padding="lg">
        <LoadingState variant="skeleton" label="Loading subject..." />
      </Card>
    );
  }
  if (error || !subject) {
    return (
      <ErrorState
        title="Unable to load subject"
        description={error ?? "Subject not found."}
        onRetry={loadSubject}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-eyebrow text-gold mb-1">
            {subject.code} · {subject.programId} · {subject.academicLevelId}
          </p>
          <h1 className="font-display text-3xl font-medium text-charcoal">
            {subject.name.en}
          </h1>
          <div className="mt-2 flex gap-2">
            <Badge variant={subject.status === "active" ? "success" : "warning"}>
              {subject.status}
            </Badge>
            {subject.isTransversalTheory && (
              <Badge variant="gold">Integrated Music Theory</Badge>
            )}
          </div>
        </div>
        <Link
          href="/admin/subjects"
          className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-charcoal hover:text-gold"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Subjects</span>
        </Link>
      </div>

      <Card padding="lg">
        <CardHeader>
          <CardTitle>Subject Configuration</CardTitle>
        </CardHeader>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Name (Spanish)" htmlFor="sd-es">
              <Input
                id="sd-es"
                disabled={!canWrite}
                value={nameEs}
                onChange={(e) => setNameEs(e.target.value)}
              />
            </FormField>
            <FormField label="Name (English)" htmlFor="sd-en">
              <Input
                id="sd-en"
                disabled={!canWrite}
                value={nameEn}
                onChange={(e) => setNameEn(e.target.value)}
              />
            </FormField>
          </div>
          <FormField label="Description" htmlFor="sd-desc">
            <Textarea
              id="sd-desc"
              rows={3}
              disabled={!canWrite}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </FormField>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Status" htmlFor="sd-st">
              <Select
                id="sd-st"
                disabled={!canWrite}
                value={status}
                onChange={(e) => setStatus(e.target.value as "active" | "inactive")}
                options={[
                  { value: "active", label: "Active" },
                  { value: "inactive", label: "Inactive" },
                ]}
              />
            </FormField>
            <div className="flex items-end pb-2">
              <Checkbox
                label="Transversal Music Theory Subject"
                disabled={!canWrite}
                checked={isTransversalTheory}
                onChange={(e) => setIsTransversalTheory(e.target.checked)}
              />
            </div>
          </div>
          {canWrite && (
            <Button type="submit" variant="primary" size="md" isLoading={saving}>
              Save Subject
            </Button>
          )}
        </form>
      </Card>
    </div>
  );
}
