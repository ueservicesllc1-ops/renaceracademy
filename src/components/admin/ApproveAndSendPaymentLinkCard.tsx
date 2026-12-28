"use client";

import * as React from "react";
import { Alert, Button, Card, FormField, Input } from "@/components/ui";

export function ApproveAndSendPaymentLinkCard({
  applicationId,
  applicantEmail,
  currentStatus,
}: {
  applicationId: string;
  applicantEmail: string;
  currentStatus: string;
}) {
  const [enrollmentFeeUsd, setEnrollmentFeeUsd] = React.useState("50");
  const [firstMonthUsd, setFirstMonthUsd] = React.useState("120");
  const [notes, setNotes] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [result, setResult] = React.useState<{
    checkoutUrl: string;
    emailSent: boolean;
    emailProvider: string;
    emailError?: string;
  } | null>(null);

  async function handleApproveAndSend(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setResult(null);

    try {
      const enrollmentFeeCents = Math.round(Number(enrollmentFeeUsd) * 100);
      const firstMonthTuitionCents = Math.round(Number(firstMonthUsd) * 100);
      const res = await fetch(
        `/api/admin/admissions/applications/${encodeURIComponent(applicationId)}/approve-and-invoice`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            enrollmentFeeCents,
            firstMonthTuitionCents,
            notes: notes.trim() || undefined,
          }),
        }
      );
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error ?? "No se pudo generar el enlace de pago");
      }
      setResult(json);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error al aprobar solicitud"
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <h3 className="font-serif text-lg text-charcoal">
        Aprobar Solicitud y Enviar Link de Pago (Matrícula + Primer Mes)
      </h3>
      <p className="mt-1 text-xs text-neutral-gray">
        Estado actual: <strong>{currentStatus}</strong> · Destinatario:{" "}
        <strong>{applicantEmail}</strong>. Al confirmarse el pago en Stripe, se
        creará automáticamente su cuenta y se enviará su correo con contraseña
        temporal.
      </p>

      {error && (
        <div className="mt-3">
          <Alert variant="error" title="Error">
            {error}
          </Alert>
        </div>
      )}

      {result && (
        <div className="mt-3 space-y-2">
          <Alert
            variant={result.emailSent ? "success" : "warning"}
            title={
              result.emailSent
                ? `Enlace de pago enviado por correo (${result.emailProvider})`
                : "Enlace de pago creado (correo pendiente de configuración)"
            }
          >
            {result.emailSent
              ? `Se envió el correo de aprobación y enlace de pago a ${applicantEmail}.`
              : result.emailError ??
                "Configura GMAIL_SMTP_USER y GMAIL_SMTP_APP_PASSWORD para envío automático."}
          </Alert>
          <div className="rounded border border-border-gray bg-warm-ivory p-3 text-xs break-all">
            <p className="font-medium text-charcoal mb-1">
              Link de Pago Stripe (copiable):
            </p>
            <a
              href={result.checkoutUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-gold-700 underline"
            >
              {result.checkoutUrl}
            </a>
          </div>
        </div>
      )}

      <form
        onSubmit={handleApproveAndSend}
        className="mt-4 grid gap-3 md:grid-cols-3"
      >
        <FormField label="Matrícula (USD)" required>
          <Input
            type="number"
            step="0.01"
            min="0"
            value={enrollmentFeeUsd}
            onChange={(e) => setEnrollmentFeeUsd(e.target.value)}
            required
          />
        </FormField>
        <FormField label="Primera Mensualidad (USD)" required>
          <Input
            type="number"
            step="0.01"
            min="0"
            value={firstMonthUsd}
            onChange={(e) => setFirstMonthUsd(e.target.value)}
            required
          />
        </FormField>
        <FormField label="Nota interna (opcional)">
          <Input
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Ej. Aprobado tras audición"
          />
        </FormField>
        <div className="md:col-span-3 flex justify-end">
          <Button type="submit" variant="gold" size="sm" disabled={busy}>
            {busy
              ? "Generando link y enviando correo..."
              : "Aprobar y Enviar Link de Pago"}
          </Button>
        </div>
      </form>
    </Card>
  );
}
