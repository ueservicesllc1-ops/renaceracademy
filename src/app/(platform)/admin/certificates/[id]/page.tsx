"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Alert } from "@/components/ui/Alert";
import { PrintableCertificateView } from "@/components/certificates/PrintableCertificateView";
import type { CertificateDocument } from "@/lib/db/certificates-models";

export default function AdminCertificateDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = params?.id ?? "";

  const [cert, setCert] = useState<CertificateDocument | null>(null);
  const [integrityVerified, setIntegrityVerified] = useState<boolean>(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const res = await fetch(`/api/admin/certificates/${id}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Failed to load certificate");
      setCert(json.certificate);
      setIntegrityVerified(Boolean(json.integrityVerified));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load");
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleAction(action: "revoke" | "reissue") {
    if (reason.trim().length < 10) {
      setError("An explicit reason of at least 10 characters is required.");
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/certificates/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, reason: reason.trim() }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Action failed");
      if (action === "reissue" && json.newCertificate?.id) {
        router.push(`/admin/certificates/${json.newCertificate.id}`);
        return;
      }
      setNotice("Certificate status updated and recorded in audit trail.");
      setReason("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="print:hidden">
        <PageHeader
          title={cert ? `Credential ${cert.certificateNumber}` : "Certificate Detail"}
          description="Immutable institutional snapshot, SHA-256 cryptographic verification, and governance controls."
          actions={
            <Link
              href="/admin/certificates"
              className="text-xs font-medium text-[#C5A46D] hover:underline"
            >
              &larr; Back to Registry
            </Link>
          }
        />
      </div>

      {error && (
        <Alert variant="error" title="Error">
          {error}
        </Alert>
      )}
      {notice && (
        <Alert variant="success" title="Updated">
          {notice}
        </Alert>
      )}

      {cert && (
        <>
          <PrintableCertificateView
            snapshot={cert.snapshot}
            status={cert.status}
          />

          <Card className="p-5 space-y-3 print:hidden">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-[#171717]">
                Cryptographic Integrity &amp; Governance
              </h2>
              <Badge variant={integrityVerified ? "success" : "error"}>
                {integrityVerified
                  ? "SHA-256 Integrity Verified"
                  : "Integrity Mismatch Detected"}
              </Badge>
            </div>
            <p className="font-mono text-xs text-[#777777] break-all">
              SHA-256: {cert.integrityHash}
            </p>
            {cert.replacesCertificateId && (
              <p className="text-xs text-[#555555]">
                Supersedes prior certificate: {cert.replacesCertificateId}
              </p>
            )}
            {cert.replacedByCertificateId && (
              <p className="text-xs text-[#555555]">
                Superseded by:{" "}
                <Link
                  href={`/admin/certificates/${cert.replacedByCertificateId}`}
                  className="text-[#C5A46D] underline"
                >
                  {cert.replacedByCertificateId}
                </Link>
              </p>
            )}

            {cert.status === "valid" && (
              <div className="border-t border-[#E7E5E0] pt-4 space-y-3">
                <Input
                  placeholder="Explicit reason for revocation or re-issuance (min 10 characters)..."
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                />
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={busy}
                    onClick={() => handleAction("reissue")}
                  >
                    Supersede &amp; Re-issue
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    disabled={busy}
                    onClick={() => handleAction("revoke")}
                  >
                    Revoke Credential
                  </Button>
                </div>
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
