"use client";

import * as React from "react";
import type { NotificationPreferencesDocument } from "@/lib/db/communications-models";
import {
  Alert,
  Button,
  Card,
  ErrorState,
  FormField,
  Input,
  LoadingState,
  Select,
  useNotifications,
} from "@/components/ui";

export function NotificationPreferencesClient() {
  const { notify } = useNotifications();
  const [prefs, setPrefs] = React.useState<NotificationPreferencesDocument | null>(
    null
  );
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/notifications/preferences");
      if (!res.ok) throw new Error("Failed to load preferences");
      const data = await res.json();
      setPrefs(data.preferences);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load preferences");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prefs) return;
    setSaving(true);
    try {
      const res = await fetch("/api/notifications/preferences", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          categories: prefs.categories,
          channels: prefs.channels,
          smsPhoneE164: prefs.smsPhoneE164,
          smsConsentGranted: prefs.smsConsentGranted,
          preferredLanguage: prefs.preferredLanguage,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Save failed");
      setPrefs(data.preferences);
      notify({
        title: "Preferences saved",
        message: "Your notification preferences have been updated.",
        tone: "success",
      });
    } catch (err) {
      notify({
        title: "Save failed",
        message: err instanceof Error ? err.message : "Could not save preferences",
        tone: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingState label="Loading notification preferences..." />;
  if (error || !prefs) {
    return <ErrorState title="Preferences unavailable" description={error ?? "Error"} onRetry={load} />;
  }

  return (
    <Card>
      <Alert variant="info" title="Mandatory Institutional Notices">
        Critical security, account, and required financial notices remain enabled per academy policy regardless of optional preferences.
      </Alert>

      <form onSubmit={handleSave} className="mt-5 space-y-5">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <h4 className="font-serif text-base text-charcoal">Categories</h4>
            {(
              [
                ["academic", "Academic updates & grades"],
                ["classes_attendance", "Classes, schedules & attendance"],
                ["lms", "Virtual Campus (LMS) courses"],
                ["institutional", "Institutional announcements"],
                ["financial", "Financial & billing notices"],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="flex items-center gap-2 text-sm text-charcoal">
                <input
                  type="checkbox"
                  checked={prefs.categories[key]}
                  onChange={(e) =>
                    setPrefs({
                      ...prefs,
                      categories: { ...prefs.categories, [key]: e.target.checked },
                    })
                  }
                />
                {label}
              </label>
            ))}
          </div>

          <div className="space-y-3">
            <h4 className="font-serif text-base text-charcoal">Delivery Channels</h4>
            <label className="flex items-center gap-2 text-sm text-charcoal">
              <input
                type="checkbox"
                checked={prefs.channels.in_app}
                onChange={(e) =>
                  setPrefs({
                    ...prefs,
                    channels: { ...prefs.channels, in_app: e.target.checked },
                  })
                }
              />
              In-App Notifications
            </label>
            <label className="flex items-center gap-2 text-sm text-charcoal">
              <input
                type="checkbox"
                checked={prefs.channels.email}
                onChange={(e) =>
                  setPrefs({
                    ...prefs,
                    channels: { ...prefs.channels, email: e.target.checked },
                  })
                }
              />
              Email Delivery (when provider configured)
            </label>
            <label className="flex items-center gap-2 text-sm text-charcoal">
              <input
                type="checkbox"
                checked={prefs.channels.sms}
                onChange={(e) =>
                  setPrefs({
                    ...prefs,
                    channels: { ...prefs.channels, sms: e.target.checked },
                  })
                }
              />
              Optional SMS Delivery (requires consent & provider)
            </label>
            <label className="flex items-center gap-2 text-xs text-neutral-gray">
              <input
                type="checkbox"
                checked={prefs.smsConsentGranted}
                onChange={(e) =>
                  setPrefs({ ...prefs, smsConsentGranted: e.target.checked })
                }
              />
              I grant consent to receive institutional SMS notices
            </label>
            <FormField label="SMS Phone (E.164, e.g. +15551234567)">
              <Input
                value={prefs.smsPhoneE164 ?? ""}
                onChange={(e) =>
                  setPrefs({ ...prefs, smsPhoneE164: e.target.value || null })
                }
                placeholder="+1..."
              />
            </FormField>
            <FormField label="Preferred Language">
              <Select
                value={prefs.preferredLanguage}
                onChange={(e) =>
                  setPrefs({
                    ...prefs,
                    preferredLanguage: e.target.value === "en" ? "en" : "es",
                  })
                }
                options={[
                  { value: "es", label: "Español" },
                  { value: "en", label: "English" },
                ]}
              />
            </FormField>
          </div>
        </div>

        <div className="flex justify-end">
          <Button type="submit" disabled={saving}>
            {saving ? "Saving..." : "Save Notification Preferences"}
          </Button>
        </div>
      </form>
    </Card>
  );
}
