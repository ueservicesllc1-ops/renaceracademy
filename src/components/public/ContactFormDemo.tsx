"use client";

import * as React from "react";
import { useLanguage } from "@/i18n/LanguageContext";
import {
  Alert,
  Button,
  FormField,
  Input,
  Select,
  Textarea,
  useNotifications,
} from "@/components/ui";

export function ContactFormDemo() {
  const { locale, t } = useLanguage();
  const { notify } = useNotifications();
  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [topic, setTopic] = React.useState("admissions");
  const [message, setMessage] = React.useState("");
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [status, setStatus] = React.useState<"idle" | "submitting" | "sent" | "error">("idle");
  const [serverError, setServerError] = React.useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const isEs = locale === "es";
    const nextErrors: Record<string, string> = {};

    if (!name.trim()) {
      nextErrors.name = isEs ? "Ingresa tu nombre completo." : "Please enter your name.";
    }
    if (!email.trim() || !email.includes("@")) {
      nextErrors.email = isEs
        ? "Ingresa un correo electrónico válido."
        : "Please enter a valid email address.";
    }
    if (message.trim().length < 10) {
      nextErrors.message = isEs
        ? "Escribe un mensaje de al menos 10 caracteres."
        : "Please enter at least 10 characters.";
    }

    setErrors(nextErrors);
    setServerError(null);
    if (Object.keys(nextErrors).length > 0) {
      setStatus("error");
      return;
    }

    setStatus("submitting");
    try {
      const res = await fetch("/api/public/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, phone, topic, message }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || t.contactPage.errorBody);
      }
      setStatus("sent");
      setName("");
      setEmail("");
      setPhone("");
      setMessage("");
      notify({
        tone: "success",
        title: t.contactPage.successTitle,
        message: t.contactPage.successBody,
      });
    } catch (err) {
      setStatus("error");
      setServerError(err instanceof Error ? err.message : t.contactPage.errorBody);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      {status === "sent" && (
        <Alert variant="success" title={t.contactPage.successTitle}>
          {t.contactPage.successBody}
        </Alert>
      )}

      {status === "error" && (
        <Alert variant="error" title={t.contactPage.errorTitle}>
          {serverError ?? t.contactPage.errorBody}
        </Alert>
      )}

      <FormField label={t.contactPage.inquiryType} htmlFor="contact-topic">
        <Select
          id="contact-topic"
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          options={t.contactPage.inquiryOptions}
        />
      </FormField>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <FormField
          label={t.contactPage.nameLabel}
          htmlFor="contact-name"
          required
          error={errors.name}
        >
          <Input
            id="contact-name"
            placeholder={locale === "es" ? "Tu nombre completo" : "Your full name"}
            value={name}
            onChange={(e) => setName(e.target.value)}
            hasError={Boolean(errors.name)}
          />
        </FormField>

        <FormField
          label={t.contactPage.emailLabel}
          htmlFor="contact-email"
          required
          error={errors.email}
        >
          <Input
            id="contact-email"
            type="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            hasError={Boolean(errors.email)}
          />
        </FormField>
      </div>

      <FormField label={t.contactPage.phoneLabel} htmlFor="contact-phone">
        <Input
          id="contact-phone"
          type="tel"
          placeholder="(000) 000-0000"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
        />
      </FormField>

      <FormField
        label={t.contactPage.messageLabel}
        htmlFor="contact-message"
        required
        error={errors.message}
      >
        <Textarea
          id="contact-message"
          rows={4}
          placeholder={
            locale === "es"
              ? "¿En qué puede ayudarte nuestro equipo académico?"
              : "How can our academic office assist you?"
          }
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          hasError={Boolean(errors.message)}
        />
      </FormField>

      <Button type="submit" variant="primary" size="md" disabled={status === "submitting"}>
        {status === "submitting"
          ? locale === "es"
            ? "Enviando..."
            : "Sending..."
          : t.contactPage.submitBtn}
      </Button>
    </form>
  );
}
