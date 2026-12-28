"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Alert } from "@/components/ui/Alert";
import type { PublicCertificateVerificationResult } from "@/lib/db/certificates-models";

export default function PublicVerifyCodePage() {
  const params = useParams<{ code: string }>();
  const code = params?.code ?? "";
  const [credential, setCredential] =
    useState<PublicCertificateVerificationResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!code) return;
    setLoading(true);
    fetch(`/api/public/verify/${encodeURIComponent(code)}`)
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error ?? "Credential not found");
        setCredential(json.credential);
      })
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Unable to verify")
      )
      .finally(() => setLoading(false));
  }, [code]);

  return (
    <div className="mx-auto max-w-2xl px-4 py-16 space-y-6">
      <div className="text-center space-y-2">
        <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#C5A46D]">
          Renacer Music Academy &bull; Official Registry
        </p>
        <h1 className="font-serif text-3xl text-[#171717]">
          Credential Verification
        </h1>
      </div>

      {loading ? (
        <Card className="p-6 text-center text-sm text-[#777777]">
          Verifying cryptographic signature and institutional registry...
        </Card>
      ) : error || !credential ? (
        <Alert variant="error" title="Verification Failed">
          {error ?? "No matching official credential was found."}
        </Alert>
      ) : (
        <Card className="p-6 space-y-4 border-[#C5A46D]/60">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E7E5E0] pb-4">
            <div>
              <p className="text-xs font-mono text-[#777777]">
                {credential.verificationCode}
              </p>
              <h2 className="font-serif text-xl text-[#171717]">
                {credential.credentialLabel.en}
              </h2>
              <p className="text-xs text-[#777777]">
                {credential.credentialLabel.es}
              </p>
            </div>
            <div className="flex flex-col items-end gap-1">
              <Badge
                variant={
                  credential.status === "valid"
                    ? "success"
                    : credential.status === "revoked"
                      ? "error"
                      : "warning"
                }
              >
                {credential.status === "valid"
                  ? "Authentic & Valid"
                  : credential.status}
              </Badge>
              <Badge variant={credential.integrityVerified ? "success" : "error"}>
                {credential.integrityVerified
                  ? "SHA-256 Verified"
                  : "Integrity Warning"}
              </Badge>
            </div>
          </div>

          <div className="grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <p className="text-xs uppercase text-[#777777]">Recipient</p>
              <p className="font-medium text-[#171717]">
                {credential.recipientFullName}
              </p>
            </div>
            <div>
              <p className="text-xs uppercase text-[#777777]">Credential Number</p>
              <p className="font-mono text-[#171717]">
                {credential.certificateNumber}
              </p>
            </div>
            {credential.programName && (
              <div>
                <p className="text-xs uppercase text-[#777777]">Program</p>
                <p className="text-[#171717]">
                  {credential.programName.en} / {credential.programName.es}
                </p>
              </div>
            )}
            {credential.academicLevelName && (
              <div>
                <p className="text-xs uppercase text-[#777777]">Academic Level</p>
                <p className="text-[#171717]">
                  {credential.academicLevelName.en} / {credential.academicLevelName.es}
                </p>
              </div>
            )}
            {credential.courseTitle && (
              <div className="sm:col-span-2">
                <p className="text-xs uppercase text-[#777777]">Digital Course</p>
                <p className="text-[#171717]">
                  {credential.courseTitle.en} / {credential.courseTitle.es}
                </p>
              </div>
            )}
            <div>
              <p className="text-xs uppercase text-[#777777]">Completion Date</p>
              <p className="text-[#171717]">{credential.completionDate}</p>
            </div>
            <div>
              <p className="text-xs uppercase text-[#777777]">Official Issue Date</p>
              <p className="text-[#171717]">{credential.issuedDate}</p>
            </div>
          </div>

          <p className="border-t border-[#E7E5E0] pt-3 text-xs text-[#777777]">
            Issued by {credential.institutionName} ({credential.institutionLocation}). For privacy protection, personal contact details, academic grades, and financial records are never exposed publicly.
          </p>
        </Card>
      )}

      <div className="text-center">
        <Link href="/verify" className="text-xs font-medium text-[#C5A46D] hover:underline">
          &larr; Verify another credential
        </Link>
      </div>
    </div>
  );
}
