"use client";

import * as React from "react";
import type { FinancialSettingsDocument } from "@/lib/db/finance-models";
import {
  Alert,
  Badge,
  Button,
  Card,
  ErrorState,
  FormField,
  Input,
  LoadingState,
  Textarea,
  useNotifications,
} from "@/components/ui";

export function FinancialSettingsClient() {
  const { notify } = useNotifications();
  const [settings, setSettings] = React.useState<FinancialSettingsDocument | null>(null);
  const [providers, setProviders] = React.useState<{
    stripe: { configured: boolean; mode: string; missing: string[] };
    paypal: { configured: boolean; mode: string; missing: string[] };
  } | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/finance/settings");
      if (!res.ok) throw new Error("Failed to load financial settings");
      const data = await res.json();
      setSettings(data.settings);
      setProviders(data.providers);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load settings");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setSaving(true);
    try {
      const res = await fetch("/api/admin/finance/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currency: settings.currency,
          defaultBillingFrequency: settings.defaultBillingFrequency,
          invoicePrefix: settings.invoicePrefix,
          defaultDueDays: settings.defaultDueDays,
          gracePeriodDays: settings.gracePeriodDays,
          latePaymentPolicy: settings.latePaymentPolicy,
          taxRateBasisPoints: settings.taxRateBasisPoints,
          enabledMethods: settings.enabledMethods,
          zelleInstructions: settings.zelleInstructions,
          receiptBrandingNotes: settings.receiptBrandingNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Save failed");
      setSettings(data.settings);
      notify({
        title: "Financial settings saved",
        message: "Updated institutional billing & Zelle settings.",
        tone: "success",
      });
    } catch (err) {
      notify({
        title: "Save failed",
        message: err instanceof Error ? err.message : "Error saving settings",
        tone: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingState label="Loading financial settings..." />;
  if (error || !settings) {
    return <ErrorState title="Settings unavailable" description={error ?? "Error"} onRetry={load} />;
  }

  return (
    <div className="space-y-6">
      {providers && (
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-base text-charcoal">Stripe Status</h3>
              <Badge variant={providers.stripe.configured ? "success" : "warning"}>
                {providers.stripe.configured
                  ? `Configured (${providers.stripe.mode})`
                  : "Not Configured"}
              </Badge>
            </div>
            <p className="mt-2 text-xs text-neutral-gray">
              Stripe secret keys live strictly in server environment variables, never in Firestore.
            </p>
          </Card>
          <Card>
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-base text-charcoal">PayPal Status</h3>
              <Badge variant={providers.paypal.configured ? "success" : "warning"}>
                {providers.paypal.configured
                  ? `Configured (${providers.paypal.mode})`
                  : "Not Configured"}
              </Badge>
            </div>
            <p className="mt-2 text-xs text-neutral-gray">
              PayPal client credentials live strictly in server environment variables, never in Firestore.
            </p>
          </Card>
        </div>
      )}

      <Card>
        <form onSubmit={handleSave} className="space-y-5">
          <div className="grid gap-4 md:grid-cols-3">
            <FormField label="Currency (ISO 4217)" required>
              <Input
                value={settings.currency}
                onChange={(e) =>
                  setSettings({ ...settings, currency: e.target.value.toUpperCase() })
                }
                maxLength={3}
              />
            </FormField>
            <FormField label="Invoice Prefix" required>
              <Input
                value={settings.invoicePrefix}
                onChange={(e) =>
                  setSettings({ ...settings, invoicePrefix: e.target.value })
                }
              />
            </FormField>
            <FormField label="Grace Period (Days)">
              <Input
                type="number"
                min={0}
                max={30}
                value={settings.gracePeriodDays}
                onChange={(e) =>
                  setSettings({ ...settings, gracePeriodDays: Number(e.target.value) })
                }
              />
            </FormField>
          </div>

          <Alert variant="info" title="Zelle Institutional Instructions">
            Configure official academy Zelle recipient details here. Never invent account details.
          </Alert>

          <div className="grid gap-4 md:grid-cols-2">
            <FormField label="Zelle Recipient Name">
              <Input
                value={settings.zelleInstructions.recipientName}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    zelleInstructions: {
                      ...settings.zelleInstructions,
                      recipientName: e.target.value,
                    },
                  })
                }
                placeholder="Official institutional recipient name"
              />
            </FormField>
            <FormField label="Zelle Email or Phone">
              <Input
                value={settings.zelleInstructions.recipientContact}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    zelleInstructions: {
                      ...settings.zelleInstructions,
                      recipientContact: e.target.value,
                    },
                  })
                }
                placeholder="Configured billing email/phone"
              />
            </FormField>
          </div>

          <FormField label="Zelle Memo Guidance">
            <Textarea
              rows={2}
              value={settings.zelleInstructions.memoGuidance}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  zelleInstructions: {
                    ...settings.zelleInstructions,
                    memoGuidance: e.target.value,
                  },
                })
              }
            />
          </FormField>

          <div className="flex justify-end">
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : "Save Financial Settings"}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
