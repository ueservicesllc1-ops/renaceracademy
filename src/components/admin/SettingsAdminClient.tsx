"use client";

import * as React from "react";
import type { InstitutionalSettingsDocument } from "@/lib/db/models";
import {
  Alert,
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

export function SettingsAdminClient({ canWrite }: { canWrite: boolean }) {
  const { notify } = useNotifications();
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);

  const [academyName, setAcademyName] = React.useState("RENACER MUSIC ACADEMY");
  const [logoReference, setLogoReference] = React.useState("");
  const [contactEmail, setContactEmail] = React.useState("");
  const [contactPhone, setContactPhone] = React.useState("");
  const [address, setAddress] = React.useState("");
  const [defaultLanguage, setDefaultLanguage] = React.useState<"es" | "en">("es");
  const [supportedLanguages, setSupportedLanguages] = React.useState<
    Array<"es" | "en">
  >(["es", "en"]);
  const [timeZone, setTimeZone] = React.useState("America/New_York");
  const [brandingNotes, setBrandingNotes] = React.useState("");

  const loadSettings = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/settings");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load settings");
      const s: InstitutionalSettingsDocument = data.settings;
      setAcademyName(s.academyName);
      setLogoReference(s.logoReference);
      setContactEmail(s.contactEmail);
      setContactPhone(s.contactPhone);
      setAddress(s.address);
      setDefaultLanguage(s.defaultLanguage);
      setSupportedLanguages(s.supportedLanguages);
      setTimeZone(s.timeZone);
      setBrandingNotes(s.brandingNotes);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load settings");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const toggleLang = (lang: "es" | "en") => {
    setSupportedLanguages((prev) =>
      prev.includes(lang) ? prev.filter((l) => l !== lang) : [...prev, lang]
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          academyName,
          logoReference,
          contactEmail,
          contactPhone,
          address,
          defaultLanguage,
          supportedLanguages,
          timeZone,
          brandingNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save settings");
      notify({
        tone: "success",
        title: "Institutional settings saved",
        message: "Updated in Firestore institutionConfig/default and logged.",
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

  if (loading) {
    return (
      <Card padding="lg">
        <LoadingState variant="skeleton" label="Loading institutional settings..." />
      </Card>
    );
  }
  if (error) {
    return (
      <ErrorState
        title="Unable to load settings"
        description={error}
        onRetry={loadSettings}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-eyebrow text-gold mb-1">Configuration</p>
        <h1 className="font-display text-3xl font-medium text-charcoal">
          Institutional Settings
        </h1>
        <p className="mt-1 text-sm text-neutral-gray">
          Configure official academy identity, contact details, languages, and time zone.
        </p>
      </div>

      {!canWrite && (
        <Alert variant="info">
          You have read-only access to institutional settings. Only Super
          Administrators and General Directors may save changes.
        </Alert>
      )}

      <Card padding="lg">
        <CardHeader>
          <CardTitle>Academy Profile & Regional Settings</CardTitle>
        </CardHeader>
        <form onSubmit={handleSave} className="space-y-5">
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <FormField label="Academy Name" htmlFor="set-name" required>
              <Input
                id="set-name"
                disabled={!canWrite}
                value={academyName}
                onChange={(e) => setAcademyName(e.target.value)}
              />
            </FormField>
            <FormField
              label="Logo Asset Reference"
              htmlFor="set-logo"
              hint="Relative path or public asset URL (never store private keys here)."
            >
              <Input
                id="set-logo"
                disabled={!canWrite}
                value={logoReference}
                onChange={(e) => setLogoReference(e.target.value)}
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <FormField label="Official Contact Email" htmlFor="set-email">
              <Input
                id="set-email"
                type="email"
                placeholder="Not configured yet"
                disabled={!canWrite}
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
              />
            </FormField>
            <FormField label="Official Contact Phone" htmlFor="set-phone">
              <Input
                id="set-phone"
                type="tel"
                placeholder="Not configured yet"
                disabled={!canWrite}
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
              />
            </FormField>
          </div>

          <FormField label="Institutional Physical Address" htmlFor="set-addr">
            <Input
              id="set-addr"
              placeholder="New Jersey, United States (enter exact address once confirmed)"
              disabled={!canWrite}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            />
          </FormField>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
            <FormField label="Default Language" htmlFor="set-def-lang">
              <Select
                id="set-def-lang"
                disabled={!canWrite}
                value={defaultLanguage}
                onChange={(e) => setDefaultLanguage(e.target.value as "es" | "en")}
                options={[
                  { value: "es", label: "Español (Default)" },
                  { value: "en", label: "English" },
                ]}
              />
            </FormField>
            <FormField label="Supported Languages">
              <div className="flex gap-5 pt-2.5">
                <Checkbox
                  label="Español"
                  disabled={!canWrite}
                  checked={supportedLanguages.includes("es")}
                  onChange={() => toggleLang("es")}
                />
                <Checkbox
                  label="English"
                  disabled={!canWrite}
                  checked={supportedLanguages.includes("en")}
                  onChange={() => toggleLang("en")}
                />
              </div>
            </FormField>
            <FormField label="Time Zone" htmlFor="set-tz">
              <Select
                id="set-tz"
                disabled={!canWrite}
                value={timeZone}
                onChange={(e) => setTimeZone(e.target.value)}
                options={[
                  { value: "America/New_York", label: "America/New_York (ET)" },
                  { value: "America/Chicago", label: "America/Chicago (CT)" },
                  { value: "America/Los_Angeles", label: "America/Los_Angeles (PT)" },
                  { value: "UTC", label: "UTC" },
                ]}
              />
            </FormField>
          </div>

          <FormField label="Academic Branding Notes" htmlFor="set-brand">
            <Textarea
              id="set-brand"
              rows={3}
              disabled={!canWrite}
              value={brandingNotes}
              onChange={(e) => setBrandingNotes(e.target.value)}
            />
          </FormField>

          {canWrite && (
            <Button type="submit" variant="primary" size="md" isLoading={saving}>
              Save Institutional Settings
            </Button>
          )}
        </form>
      </Card>
    </div>
  );
}
