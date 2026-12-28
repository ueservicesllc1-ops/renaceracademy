"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";
import { EmptyState } from "@/components/ui/EmptyState";
import { PrintableCertificateView } from "@/components/certificates/PrintableCertificateView";
import {
  CREDENTIAL_CATEGORY_LABELS,
  type CertificateSnapshotV1,
  type CertificateStatus,
  type CredentialCategory,
} from "@/lib/db/certificates-models";

interface StudentCertItem {
  id: string;
  certificateNumber: string;
  verificationCode: string;
  credentialCategory: CredentialCategory;
  status: CertificateStatus;
  snapshot: CertificateSnapshotV1;
  issuedAt: string;
  revokedAt: string | null;
}

export default function StudentCertificatesPage() {
  const [items, setItems] = useState<StudentCertItem[]>([]);
  const [selected, setSelected] = useState<StudentCertItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/student/certificates")
      .then((r) => r.json())
      .then((json) => {
        if (json.error) throw new Error(json.error);
        const list: StudentCertItem[] = json.items ?? [];
        setItems(list);
        if (list.length > 0) setSelected(list[0]);
      })
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Failed to load certificates")
      )
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div className="print:hidden">
        <PageHeader
          title="My Certificates & Diplomas"
          description="View and print your official Renacer Music Academy credentials, or share your public verification link."
          actions={
            <Link href="/student/transcript">
              <Button size="sm" variant="secondary">
                View Official Transcript
              </Button>
            </Link>
          }
        />
      </div>

      {error && (
        <Alert variant="error" title="Error">
          {error}
        </Alert>
      )}

      {loading ? (
        <Card className="p-6 text-sm text-[#777777]">Loading your credentials...</Card>
      ) : items.length === 0 ? (
        <EmptyState
          title="No certificates issued yet"
          description="Your official level certificates, digital course certificates, and graduation diplomas will appear here once issued by academic leadership."
        />
      ) : (
        <div className="space-y-6">
          <div className="grid gap-3 md:grid-cols-3 print:hidden">
            {items.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelected(c)}
                className={`rounded-sm border p-4 text-left transition-colors ${
                  selected?.id === c.id
                    ? "border-[#C5A46D] bg-[#F7F5F0]"
                    : "border-[#E7E5E0] bg-white hover:border-[#171717]/40"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-mono text-[#777777]">
                    {c.certificateNumber}
                  </span>
                  <Badge variant={c.status === "valid" ? "success" : "warning"}>
                    {c.status}
                  </Badge>
                </div>
                <p className="mt-1 text-sm font-medium text-[#171717]">
                  {CREDENTIAL_CATEGORY_LABELS[c.credentialCategory].en}
                </p>
                <p className="mt-1 text-xs text-[#777777]">
                  Issued {c.snapshot.issuedDate}
                </p>
              </button>
            ))}
          </div>

          {selected && (
            <PrintableCertificateView
              snapshot={selected.snapshot}
              status={selected.status}
            />
          )}
        </div>
      )}
    </div>
  );
}
