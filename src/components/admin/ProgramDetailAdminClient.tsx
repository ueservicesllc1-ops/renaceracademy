"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import type { ProgramDocument, ProgramStatus } from "@/lib/db/models";
import {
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
  Select,
  Textarea,
  useNotifications,
} from "@/components/ui";

export function ProgramDetailAdminClient({
  programId,
  canWrite,
}: {
  programId: string;
  canWrite: boolean;
}) {
  const { notify } = useNotifications();
  const [program, setProgram] = React.useState<ProgramDocument | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [code, setCode] = React.useState("");
  const [nameEs, setNameEs] = React.useState("");
  const [nameEn, setNameEn] = React.useState("");
  const [descriptionEs, setDescriptionEs] = React.useState("");
  const [descriptionEn, setDescriptionEn] = React.useState("");
  const [adminDesc, setAdminDesc] = React.useState("");
  const [status, setStatus] = React.useState<ProgramStatus>("active");
  const [saving, setSaving] = React.useState(false);
  const [confirmArchive, setConfirmArchive] = React.useState(false);

  const loadProgram = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/programs/${programId}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Program not found");
      const p: ProgramDocument = data.program;
      setProgram(p);
      setCode(p.code);
      setNameEs(p.name.es);
      setNameEn(p.name.en);
      setDescriptionEs(p.description.es);
      setDescriptionEn(p.description.en);
      setAdminDesc(p.administrativeDescription);
      setStatus(p.status);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load program");
    } finally {
      setLoading(false);
    }
  }, [programId]);

  React.useEffect(() => {
    loadProgram();
  }, [loadProgram]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/programs/${programId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: code.trim().toUpperCase(),
          nameEs,
          nameEn,
          descriptionEs,
          descriptionEn,
          administrativeDescription: adminDesc,
          status,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Update failed");
      setProgram(data.program);
      notify({ tone: "success", title: "Program updated" });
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
        <LoadingState variant="skeleton" label="Loading program..." />
      </Card>
    );
  }
  if (error || !program) {
    return (
      <ErrorState
        title="Unable to load program"
        description={error ?? "Program not found."}
        onRetry={loadProgram}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-eyebrow text-gold mb-1">{program.code}</p>
          <h1 className="font-display text-3xl font-medium text-charcoal">
            {program.name.en}
          </h1>
          <div className="mt-2 flex gap-2">
            <Badge variant="gold">{program.status}</Badge>
            <Badge variant="default">Department: {program.departmentId}</Badge>
          </div>
        </div>
        <Link
          href="/admin/programs"
          className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-charcoal hover:text-gold"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Programs</span>
        </Link>
      </div>

      <Card padding="lg">
        <CardHeader>
          <CardTitle>Program Configuration</CardTitle>
        </CardHeader>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Program Code" htmlFor="ep-code">
              <Input
                id="ep-code"
                disabled={!canWrite}
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
            </FormField>
            <FormField label="Status" htmlFor="ep-st">
              <Select
                id="ep-st"
                disabled={!canWrite}
                value={status}
                onChange={(e) => setStatus(e.target.value as ProgramStatus)}
                options={[
                  { value: "draft", label: "Draft" },
                  { value: "active", label: "Active" },
                  { value: "inactive", label: "Inactive" },
                  { value: "archived", label: "Archived" },
                ]}
              />
            </FormField>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Name (Spanish)" htmlFor="ep-nes">
              <Input
                id="ep-nes"
                disabled={!canWrite}
                value={nameEs}
                onChange={(e) => setNameEs(e.target.value)}
              />
            </FormField>
            <FormField label="Name (English)" htmlFor="ep-nen">
              <Input
                id="ep-nen"
                disabled={!canWrite}
                value={nameEn}
                onChange={(e) => setNameEn(e.target.value)}
              />
            </FormField>
          </div>
          <FormField label="Description (Spanish)" htmlFor="ep-des">
            <Textarea
              id="ep-des"
              rows={2}
              disabled={!canWrite}
              value={descriptionEs}
              onChange={(e) => setDescriptionEs(e.target.value)}
            />
          </FormField>
          <FormField label="Description (English)" htmlFor="ep-den">
            <Textarea
              id="ep-den"
              rows={2}
              disabled={!canWrite}
              value={descriptionEn}
              onChange={(e) => setDescriptionEn(e.target.value)}
            />
          </FormField>
          <FormField label="Administrative Description" htmlFor="ep-adm">
            <Textarea
              id="ep-adm"
              rows={2}
              disabled={!canWrite}
              value={adminDesc}
              onChange={(e) => setAdminDesc(e.target.value)}
            />
          </FormField>

          {canWrite && (
            <div className="flex flex-wrap gap-3 pt-2">
              <Button type="submit" variant="primary" size="md" isLoading={saving}>
                Save Program
              </Button>
              {program.status !== "inactive" && (
                <Button
                  type="button"
                  variant="outline"
                  size="md"
                  onClick={() => setConfirmArchive(true)}
                >
                  Deactivate Program
                </Button>
              )}
            </div>
          )}
        </form>
      </Card>

      <ConfirmDialog
        open={confirmArchive}
        onClose={() => setConfirmArchive(false)}
        onConfirm={async () => {
          setStatus("inactive");
          await fetch(`/api/admin/programs/${programId}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ status: "inactive" }),
          });
          notify({
            tone: "info",
            title: "Program deactivated",
            message: "Historical enrollments remain preserved.",
          });
          loadProgram();
        }}
        title="Deactivate this academic program?"
        description="Existing enrollments remain historically intact. New enrollments will be prevented while inactive."
        destructive
      />
    </div>
  );
}
