"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { Alert, Button, Card, FormField, Input } from "@/components/ui";
import { useLanguage } from "@/i18n/LanguageContext";

export default function ChangePasswordPage() {
  const router = useRouter();
  const { locale } = useLanguage();
  const isEs = locale === "es";

  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (newPassword.length < 8) {
      setError(
        isEs
          ? "La nueva contraseña debe tener al menos 8 caracteres."
          : "New password must be at least 8 characters."
      );
      return;
    }
    if (newPassword !== confirmPassword) {
      setError(
        isEs
          ? "Las contraseñas no coinciden."
          : "Passwords do not match."
      );
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/auth/complete-password-change", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newPassword }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error ?? "Failed to update password");
      }
      router.push(json.redirectTo ?? "/student");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isEs
            ? "No se pudo cambiar la contraseña."
            : "Could not change password."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="mx-auto max-w-md px-4 py-16 sm:px-6 lg:py-24">
      <div className="mb-8 flex flex-col items-center text-center">
        <BrandLogo variant="secondary" size="md" />
        <h1 className="mt-6 font-display text-3xl font-medium text-charcoal">
          {isEs ? "Cambia tu Contraseña" : "Change Your Password"}
        </h1>
        <p className="mt-1.5 text-sm text-neutral-gray">
          {isEs
            ? "Por seguridad, elige tu contraseña personal antes de ingresar a tu portal."
            : "For security, choose your personal password before accessing your portal."}
        </p>
      </div>

      <Card padding="lg">
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <Alert variant="error" title={isEs ? "Error" : "Error"}>
              {error}
            </Alert>
          )}
          <FormField
            label={isEs ? "Nueva Contraseña" : "New Password"}
            required
          >
            <Input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              minLength={8}
              required
            />
          </FormField>
          <FormField
            label={isEs ? "Confirmar Nueva Contraseña" : "Confirm New Password"}
            required
          >
            <Input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              minLength={8}
              required
            />
          </FormField>
          <Button type="submit" variant="gold" className="w-full" disabled={saving}>
            {saving
              ? isEs
                ? "Guardando..."
                : "Saving..."
              : isEs
                ? "Guardar y Entrar a Mi Portal"
                : "Save & Enter My Portal"}
          </Button>
        </form>
      </Card>
    </section>
  );
}
