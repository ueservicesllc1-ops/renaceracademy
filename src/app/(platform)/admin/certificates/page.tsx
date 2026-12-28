"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { Alert } from "@/components/ui/Alert";
import { EmptyState } from "@/components/ui/EmptyState";
import {
  CREDENTIAL_CATEGORIES,
  CREDENTIAL_CATEGORY_LABELS,
  type CertificateDocument,
} from "@/lib/db/certificates-models";

export default function AdminCertificatesPage() {
  const [items, setItems] = useState<CertificateDocument[]>([]);
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const sp = new URLSearchParams();
      if (category) sp.set("credentialCategory", category);
      if (status) sp.set("status", status);
      const res = await fetch(`/api/admin/certificates?${sp.toString()}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Failed to load certificates");
      setItems(json.items ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load");
    } finally {
      setLoading(false);
    }
  }, [category, status]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Institutional Certificates & Diplomas"
        description="Issue, verify, revoke, and re-issue official Renacer Music Academy credentials with cryptographic integrity."
        actions={
          <div className="flex flex-wrap gap-2">
            <Link href="/admin/certificates/settings">
              <Button size="sm" variant="secondary">
                Signatories &amp; Policy
              </Button>
            </Link>
            <Link href="/admin/certificates/issue">
              <Button size="sm" variant="gold">
                Issue Credential
              </Button>
            </Link>
          </div>
        }
      />

      {error && (
        <Alert variant="error" title="Error">
          {error}
        </Alert>
      )}

      <Card className="p-4 grid gap-3 md:grid-cols-3">
        <Select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          options={[
            { value: "", label: "All Credential Categories" },
            ...CREDENTIAL_CATEGORIES.map((c) => ({
              value: c,
              label: CREDENTIAL_CATEGORY_LABELS[c].en,
            })),
          ]}
        />
        <Select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          options={[
            { value: "", label: "All Statuses" },
            { value: "valid", label: "Valid" },
            { value: "revoked", label: "Revoked" },
            { value: "superseded", label: "Superseded" },
          ]}
        />
        <Button size="sm" variant="secondary" onClick={load}>
          Refresh Registry
        </Button>
      </Card>

      {loading ? (
        <Card className="p-6 text-sm text-[#777777]">Loading credential registry...</Card>
      ) : items.length === 0 ? (
        <EmptyState
          title="No credentials issued yet"
          description="Official certificates and diplomas require authorized academic leadership issuance."
        />
      ) : (
        <Card className="overflow-x-auto p-0">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E7E5E0] bg-[#F7F5F0] text-xs uppercase text-[#777777]">
              <tr>
                <th className="px-4 py-3">Credential</th>
                <th className="px-4 py-3">Recipient</th>
                <th className="px-4 py-3">Verification Code</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7E5E0]">
              {items.map((c) => (
                <tr key={c.id} className="hover:bg-[#FAF9F6]">
                  <td className="px-4 py-3">
                    <p className="font-medium text-[#171717]">
                      {CREDENTIAL_CATEGORY_LABELS[c.credentialCategory].en}
                    </p>
                    <p className="text-xs text-[#777777]">
                      {c.certificateNumber} &bull; Issued {c.snapshot.issuedDate}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="text-[#171717]">{c.snapshot.recipientFullName}</p>
                    <p className="text-xs text-[#777777]">{c.studentId}</p>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-[#171717]">
                    {c.verificationCode}
                  </td>
                  <td className="px-4 py-3">
                    <Badge
                      variant={
                        c.status === "valid"
                          ? "success"
                          : c.status === "revoked"
                            ? "error"
                            : "warning"
                      }
                    >
                      {c.status}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      href={`/admin/certificates/${c.id}`}
                      className="text-xs font-medium text-[#C5A46D] hover:underline"
                    >
                      Inspect &rarr;
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}
