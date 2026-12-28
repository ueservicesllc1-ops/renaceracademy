"use client";

import React, { useEffect, useState } from "react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";
import type {
  CertificatePolicyDocument,
  FinancialClearancePolicy,
} from "@/lib/db/certificates-models";

export default function AdminCertificateSettingsPage() {
  const [policy, setPolicy] = useState<CertificatePolicyDocument | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/admin/certificates/policy")
      .then((r) => r.json())
      .then((json) => {
        if (json.policy) setPolicy(json.policy);
      })
      .catch(() => setError("Failed to load certificate policy"));
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!policy) return;
    setSaving(true);
    setError(null);
    setSaved(null);
    try {
      const res = await fetch("/api/admin/certificates/policy", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          signatories: policy.signatories,
          financialClearancePolicy: policy.financialClearancePolicy,
          defaultLanguage: policy.defaultLanguage,
          institutionalSealText: policy.institutionalSealText,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Save failed");
      setPolicy(json.policy);
      setSaved("Certificate signatories and policy saved to institutionConfig/certificatePolicy.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Certificate Signatories & Issuance Policy"
        description="Configure authorized institutional signatories, bilingual titles, seal text, and financial-vs-academic separation policy."
      />

      {error && (
        <Alert variant="error" title="Error">
          {error}
        </Alert>
      )}
      {saved && (
        <Alert variant="success" title="Saved">
          {saved}
        </Alert>
      )}

      {!policy ? (
        <Card className="p-6 text-sm text-[#777777]">Loading policy...</Card>
      ) : (
        <form onSubmit={handleSave} className="space-y-4">
          <Card className="p-5 grid gap-4 md:grid-cols-2">
            <div>
              <label className="text-xs font-medium text-[#171717]">
                Financial Clearance Policy (Separate from Academic Eligibility)
              </label>
              <Select
                value={policy.financialClearancePolicy}
                onChange={(e) =>
                  setPolicy({
                    ...policy,
                    financialClearancePolicy: e.target
                      .value as FinancialClearancePolicy,
                  })
                }
                options={[
                  { value: "none", label: "None (No financial warning)" },
                  {
                    value: "warn_admin",
                    label: "Warn Administrator (Non-blocking)",
                  },
                  {
                    value: "require_director_override",
                    label: "Require Explicit Director Override",
                  },
                ]}
              />
            </div>

            <div>
              <label className="text-xs font-medium text-[#171717]">
                Institutional Seal Text
              </label>
              <Input
                value={policy.institutionalSealText}
                onChange={(e) =>
                  setPolicy({ ...policy, institutionalSealText: e.target.value })
                }
              />
            </div>
          </Card>

          <Card className="p-5 space-y-4">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-[#171717]">
              Authorized Institutional Signatories
            </h2>
            {policy.signatories.map((sig, idx) => (
              <div key={idx} className="grid gap-3 md:grid-cols-3">
                <Input
                  placeholder="Signatory Full Name"
                  value={sig.name}
                  onChange={(e) =>
                    setPolicy({
                      ...policy,
                      signatories: policy.signatories.map((s, i) =>
                        i === idx ? { ...s, name: e.target.value } : s
                      ),
                    })
                  }
                />
                <Input
                  placeholder="Title (English)"
                  value={sig.titleEn}
                  onChange={(e) =>
                    setPolicy({
                      ...policy,
                      signatories: policy.signatories.map((s, i) =>
                        i === idx ? { ...s, titleEn: e.target.value } : s
                      ),
                    })
                  }
                />
                <Input
                  placeholder="Title (Spanish)"
                  value={sig.titleEs}
                  onChange={(e) =>
                    setPolicy({
                      ...policy,
                      signatories: policy.signatories.map((s, i) =>
                        i === idx ? { ...s, titleEs: e.target.value } : s
                      ),
                    })
                  }
                />
              </div>
            ))}
          </Card>

          <div className="flex justify-end">
            <Button type="submit" variant="gold" disabled={saving}>
              {saving ? "Saving..." : "Save Certificate Policy"}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
