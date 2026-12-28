"use client";

import * as React from "react";
import {
  NOTIFICATION_CATEGORIES,
  type NotificationTemplateDocument,
} from "@/lib/db/communications-models";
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

export function TemplatesAdminClient() {
  const { notify } = useNotifications();
  const [items, setItems] = React.useState<NotificationTemplateDocument[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [code, setCode] = React.useState("");
  const [name, setName] = React.useState("");
  const [category, setCategory] = React.useState("institutional");
  const [subjectEs, setSubjectEs] = React.useState("");
  const [subjectEn, setSubjectEn] = React.useState("");
  const [bodyEs, setBodyEs] = React.useState("");
  const [bodyEn, setBodyEn] = React.useState("");
  const [variablesCsv, setVariablesCsv] = React.useState("recipientName,academyName");

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/communications/templates");
      if (!res.ok) throw new Error("Failed to load templates");
      const data = await res.json();
      setItems(data.items ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load templates");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const allowedVariables = variablesCsv
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    try {
      const res = await fetch("/api/admin/communications/templates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: code.toUpperCase().trim(),
          name,
          category,
          subjectEs,
          subjectEn,
          bodyEs,
          bodyEn,
          allowedVariables,
          status: "active",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to save template");
      notify({
        title: "Template saved",
        message: `Template ${data.item.code} validated and stored.`,
        tone: "success",
      });
      setCode("");
      setName("");
      await load();
    } catch (err) {
      notify({
        title: "Error",
        message: err instanceof Error ? err.message : "Could not save template",
        tone: "error",
      });
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <h3 className="mb-3 font-serif text-lg text-charcoal">
          Create or Update Bilingual Template
        </h3>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid gap-4 md:grid-cols-3">
            <FormField label="Template Code" required>
              <Input
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="e.g., WELCOME_STUDENT"
                required
              />
            </FormField>
            <FormField label="Template Name" required>
              <Input value={name} onChange={(e) => setName(e.target.value)} required />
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
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <FormField label="Subject (Spanish)" required>
              <Input value={subjectEs} onChange={(e) => setSubjectEs(e.target.value)} required />
            </FormField>
            <FormField label="Subject (English)" required>
              <Input value={subjectEn} onChange={(e) => setSubjectEn(e.target.value)} required />
            </FormField>
            <FormField label="Body (Spanish)" required>
              <Textarea rows={3} value={bodyEs} onChange={(e) => setBodyEs(e.target.value)} required />
            </FormField>
            <FormField label="Body (English)" required>
              <Textarea rows={3} value={bodyEn} onChange={(e) => setBodyEn(e.target.value)} required />
            </FormField>
          </div>
          <FormField label="Allowed Variables (comma-separated)">
            <Input
              value={variablesCsv}
              onChange={(e) => setVariablesCsv(e.target.value)}
            />
          </FormField>
          <div className="flex justify-end">
            <Button type="submit">Save Template</Button>
          </div>
        </form>
      </Card>

      {loading ? (
        <LoadingState label="Loading communication templates..." />
      ) : error ? (
        <ErrorState title="Could not load templates" description={error} onRetry={load} />
      ) : items.length === 0 ? (
        <EmptyState
          title="No templates configured"
          description="Create bilingual templates with allowlisted variables to standardize institutional communications."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {items.map((t) => (
            <Card key={t.id}>
              <div className="flex items-center justify-between">
                <p className="font-medium text-charcoal">
                  {t.code} — {t.name}
                </p>
                <Badge variant={t.status === "active" ? "success" : "default"}>
                  {t.status}
                </Badge>
              </div>
              <p className="mt-1 text-xs text-neutral-gray">
                Variables: {t.allowedVariables.join(", ") || "None"}
              </p>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
