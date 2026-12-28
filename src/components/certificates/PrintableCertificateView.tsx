"use client";

import React, { useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import {
  CREDENTIAL_CATEGORY_LABELS,
  type CertificateSnapshotV1,
  type CertificateStatus,
} from "@/lib/db/certificates-models";
import {
  buildCanonicalVerificationUrl,
  generateQrMatrix,
} from "@/lib/certificates/qr-svg";

interface PrintableCertificateViewProps {
  snapshot: CertificateSnapshotV1;
  status: CertificateStatus;
  defaultLang?: "es" | "en";
}

export function PrintableCertificateView({
  snapshot,
  status,
  defaultLang = "en",
}: PrintableCertificateViewProps) {
  const [lang, setLang] = useState<"es" | "en">(defaultLang);
  const verifyUrl = useMemo(
    () => buildCanonicalVerificationUrl(snapshot.verificationCode),
    [snapshot.verificationCode]
  );
  const qrMatrix = useMemo(() => generateQrMatrix(verifyUrl), [verifyUrl]);

  const isEs = lang === "es";
  const categoryLabel = CREDENTIAL_CATEGORY_LABELS[snapshot.credentialCategory];
  const isCourseOnly = snapshot.credentialCategory === "digital_course_certificate";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant={lang === "en" ? "primary" : "secondary"}
            onClick={() => setLang("en")}
          >
            English
          </Button>
          <Button
            size="sm"
            variant={lang === "es" ? "primary" : "secondary"}
            onClick={() => setLang("es")}
          >
            Español
          </Button>
          <Badge
            variant={
              status === "valid"
                ? "success"
                : status === "revoked"
                  ? "error"
                  : "warning"
            }
          >
            {status}
          </Badge>
        </div>
        <Button size="sm" variant="gold" onClick={() => window.print()}>
          {isEs ? "Imprimir / Guardar PDF" : "Print / Save PDF"}
        </Button>
      </div>

      {/* Institutional Printable Certificate Frame */}
      <div className="relative mx-auto max-w-4xl border-2 border-[#C5A46D] bg-[#F7F5F0] p-3 text-[#171717] print:max-w-none print:border-2">
        <div className="border border-[#C5A46D]/70 bg-[#FFFFFF] px-8 py-10 md:px-14 md:py-12">
          {status !== "valid" && (
            <div className="mb-4 border border-error/40 bg-error-bg px-3 py-2 text-center text-xs font-semibold uppercase tracking-widest text-error">
              {status === "revoked"
                ? isEs
                  ? "CREDENCIAL REVOCADA — NO VÁLIDA"
                  : "REVOKED CREDENTIAL — NOT VALID"
                : isEs
                  ? "CREDENCIAL REEMPLAZADA POR NUEVA EMISIÓN"
                  : "SUPERSEDED CREDENTIAL"}
            </div>
          )}

          {/* Institutional Header */}
          <div className="text-center space-y-2">
            <p className="text-xs font-semibold uppercase tracking-[0.28em] text-[#C5A46D]">
              {snapshot.institutionName}
            </p>
            <p className="text-[11px] uppercase tracking-[0.18em] text-[#777777]">
              {isEs
                ? "Formación musical con excelencia y propósito"
                : "Music Education with Excellence and Purpose"}
            </p>
            <div className="mx-auto my-4 h-px w-24 bg-[#C5A46D]" />
            <h1 className="font-serif text-2xl md:text-3xl tracking-wide text-[#101010]">
              {isEs ? categoryLabel.es : categoryLabel.en}
            </h1>
            {isCourseOnly && (
              <p className="text-[11px] uppercase tracking-wider text-[#777777]">
                {isEs
                  ? "Renacer Music Campus — Curso Digital (No equivale a diploma de programa completo)"
                  : "Renacer Music Campus — Digital Course (Distinct from full academic level or program diploma)"}
              </p>
            )}
          </div>

          {/* Recipient & Academic Achievement */}
          <div className="my-8 text-center space-y-3">
            <p className="text-xs uppercase tracking-[0.2em] text-[#777777]">
              {isEs ? "Otorgado oficialmente a" : "Officially Conferred Upon"}
            </p>
            <p className="font-serif text-3xl md:text-4xl text-[#171717]">
              {snapshot.recipientFullName}
            </p>
            <p className="mx-auto max-w-2xl text-sm leading-relaxed text-[#444444]">
              {isEs
                ? "Por haber cumplido satisfactoriamente los requisitos académicos establecidos por Renacer Music Academy"
                : "For having satisfactorily fulfilled the institutional academic requirements established by Renacer Music Academy"}
              {snapshot.programNameEn && (
                <>
                  {isEs ? " en el programa de " : " in the program of "}
                  <strong className="text-[#171717]">
                    {isEs ? snapshot.programNameEs : snapshot.programNameEn}
                  </strong>
                </>
              )}
              {snapshot.academicLevelNameEn && (
                <>
                  {isEs ? " — Nivel " : " — Level: "}
                  <strong className="text-[#171717]">
                    {isEs ? snapshot.academicLevelNameEs : snapshot.academicLevelNameEn}
                  </strong>
                </>
              )}
              {snapshot.courseTitleEn && (
                <>
                  {isEs ? " en el curso digital " : " for the digital course "}
                  <strong className="text-[#171717]">
                    {isEs ? snapshot.courseTitleEs : snapshot.courseTitleEn}
                  </strong>
                </>
              )}
              .
            </p>
            {(snapshot.recognitionNoteEn || snapshot.recognitionNoteEs) && (
              <p className="mx-auto max-w-xl text-xs italic text-[#555555]">
                {isEs
                  ? snapshot.recognitionNoteEs || snapshot.recognitionNoteEn
                  : snapshot.recognitionNoteEn || snapshot.recognitionNoteEs}
              </p>
            )}
          </div>

          {/* Signatories */}
          <div className="mt-10 grid gap-8 sm:grid-cols-2">
            {snapshot.signatories.map((sig, idx) => (
              <div key={`${sig.name}-${idx}`} className="text-center">
                <div className="mx-auto mb-2 h-px w-48 bg-[#171717]/40" />
                <p className="text-sm font-semibold text-[#171717]">{sig.name}</p>
                <p className="text-xs text-[#777777]">
                  {isEs ? sig.titleEs : sig.titleEn}
                </p>
              </div>
            ))}
          </div>

          {/* Dates, Verification Code & Inline SVG QR */}
          <div className="mt-10 flex flex-wrap items-end justify-between gap-4 border-t border-[#E7E5E0] pt-6 text-xs text-[#555555]">
            <div className="space-y-1">
              <p>
                <strong>{isEs ? "No. de Credencial:" : "Credential ID:"}</strong>{" "}
                {snapshot.certificateNumber}
              </p>
              <p>
                <strong>{isEs ? "Fecha de Finalización:" : "Completion Date:"}</strong>{" "}
                {snapshot.completionDate}
              </p>
              <p>
                <strong>{isEs ? "Fecha de Emisión:" : "Official Issue Date:"}</strong>{" "}
                {snapshot.issuedDate}
              </p>
              <p>
                <strong>{isEs ? "Código de Verificación:" : "Verification Code:"}</strong>{" "}
                <span className="font-mono text-[#171717]">
                  {snapshot.verificationCode}
                </span>
              </p>
              <p className="text-[11px] text-[#777777]">
                {snapshot.institutionLocation} &bull; {verifyUrl}
              </p>
            </div>

            <div className="flex flex-col items-center gap-1">
              <svg
                width={96}
                height={96}
                viewBox={`0 0 ${qrMatrix.length + 4} ${qrMatrix.length + 4}`}
                role="img"
                aria-label={`QR verification code for ${snapshot.verificationCode}`}
                className="border border-[#E7E5E0] bg-white"
              >
                <rect
                  width={qrMatrix.length + 4}
                  height={qrMatrix.length + 4}
                  fill="#FFFFFF"
                />
                {qrMatrix.map((row, rIdx) =>
                  row.map((dark, cIdx) =>
                    dark ? (
                      <rect
                        key={`${rIdx}-${cIdx}`}
                        x={cIdx + 2}
                        y={rIdx + 2}
                        width={1}
                        height={1}
                        fill="#171717"
                      />
                    ) : null
                  )
                )}
              </svg>
              <span className="text-[10px] uppercase tracking-wider text-[#777777]">
                {isEs ? "Verificar en línea" : "Scan to Verify"}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
