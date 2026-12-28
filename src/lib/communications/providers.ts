import nodemailer from "nodemailer";
import { getServerEmailEnv, getServerSmsEnv } from "@/lib/env";

type FetchFn = typeof fetch;

export function isValidE164Phone(phone: string): boolean {
  return /^\+[1-9]\d{7,14}$/.test(phone.trim());
}

/**
 * Server-side Email provider adapter.
 * Priority:
 *  1. Explicit override (used by tests) or Resend REST API (`EMAIL_PROVIDER_API_KEY`)
 *  2. Google Gmail SMTP via App Password (`GMAIL_SMTP_USER` + `GMAIL_SMTP_APP_PASSWORD`)
 * Never exposes credentials to the browser and never claims delivery succeeded unless accepted.
 */
export async function sendEmailViaProvider(params: {
  to: string;
  subject: string;
  htmlBody: string;
  textBody: string;
  idempotencyKey: string;
  apiKeyOverride?: string;
  fromAddressOverride?: string;
  fetchImpl?: FetchFn;
}): Promise<{
  configured: boolean;
  accepted: boolean;
  providerName: string;
  providerMessageId: string | null;
  error?: string;
}> {
  // 1. Google Gmail App Password SMTP (when no explicit Resend override is passed)
  const gmailUser = (process.env.GMAIL_SMTP_USER ?? "").trim();
  const gmailAppPassword = (process.env.GMAIL_SMTP_APP_PASSWORD ?? "")
    .replace(/\s+/g, "")
    .trim();

  if (!params.apiKeyOverride && !params.fetchImpl && gmailUser && gmailAppPassword) {
    try {
      const transporter = nodemailer.createTransport({
        host: "smtp.gmail.com",
        port: 465,
        secure: true,
        auth: {
          user: gmailUser,
          pass: gmailAppPassword,
        },
      });
      const fromAddress =
        params.fromAddressOverride ||
        process.env.EMAIL_FROM_ADDRESS ||
        `Renacer Music Academy <${gmailUser}>`;

      const info = await transporter.sendMail({
        from: fromAddress,
        to: params.to,
        subject: params.subject,
        text: params.textBody,
        html: params.htmlBody,
      });

      return {
        configured: true,
        accepted: Boolean(info.messageId),
        providerName: "gmail_smtp",
        providerMessageId: info.messageId ?? null,
      };
    } catch (err) {
      return {
        configured: true,
        accepted: false,
        providerName: "gmail_smtp",
        providerMessageId: null,
        error: err instanceof Error ? err.message : "Gmail SMTP error",
      };
    }
  }

  // 2. Resend REST API
  const env = getServerEmailEnv();
  const apiKey = params.apiKeyOverride ?? env.config?.apiKey ?? "";
  const fromAddress = params.fromAddressOverride ?? env.config?.fromAddress ?? "";

  if (!apiKey || !fromAddress) {
    return {
      configured: false,
      accepted: false,
      providerName: "resend",
      providerMessageId: null,
      error: `Email provider is not configured (${env.missing.join(", ")} or GMAIL_SMTP_USER/GMAIL_SMTP_APP_PASSWORD)`,
    };
  }

  const fetcher = params.fetchImpl ?? fetch;
  try {
    const res = await fetcher("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "Idempotency-Key": params.idempotencyKey,
      },
      body: JSON.stringify({
        from: fromAddress,
        to: [params.to],
        subject: params.subject,
        html: params.htmlBody,
        text: params.textBody,
      }),
    });

    const data = (await res.json()) as { id?: string; message?: string };
    if (!res.ok || !data.id) {
      return {
        configured: true,
        accepted: false,
        providerName: "resend",
        providerMessageId: null,
        error: data.message ?? `Email provider rejected request (HTTP ${res.status})`,
      };
    }

    return {
      configured: true,
      accepted: true,
      providerName: "resend",
      providerMessageId: data.id,
    };
  } catch (err) {
    return {
      configured: true,
      accepted: false,
      providerName: "resend",
      providerMessageId: null,
      error: err instanceof Error ? err.message : "Email network error",
    };
  }
}

/**
 * Optional server-side SMS provider adapter (Twilio REST API compatible).
 * Strictly disabled unless `SMS_NOTIFICATIONS_ENABLED=true` and credentials are configured.
 */
export async function sendSmsViaProvider(params: {
  toPhoneE164: string;
  body: string;
  enabledOverride?: boolean;
  accountSidOverride?: string;
  authTokenOverride?: string;
  fromNumberOverride?: string;
  fetchImpl?: FetchFn;
}): Promise<{
  configured: boolean;
  accepted: boolean;
  providerName: string;
  providerMessageId: string | null;
  error?: string;
}> {
  if (!isValidE164Phone(params.toPhoneE164)) {
    return {
      configured: false,
      accepted: false,
      providerName: "twilio",
      providerMessageId: null,
      error: "Invalid E.164 destination phone number",
    };
  }

  const env = getServerSmsEnv();
  const enabled = params.enabledOverride ?? env.enabled;
  const accountSid = params.accountSidOverride ?? env.config?.accountSid ?? "";
  const authToken = params.authTokenOverride ?? env.config?.authToken ?? "";
  const fromNumber = params.fromNumberOverride ?? env.config?.fromNumber ?? "";

  if (!enabled || !accountSid || !authToken || !fromNumber) {
    return {
      configured: false,
      accepted: false,
      providerName: "twilio",
      providerMessageId: null,
      error: "SMS provider is disabled or credentials are not configured",
    };
  }

  const fetcher = params.fetchImpl ?? fetch;
  const basic = Buffer.from(`${accountSid}:${authToken}`).toString("base64");
  const form = new URLSearchParams({
    To: params.toPhoneE164,
    From: fromNumber,
    Body: params.body.slice(0, 320),
  });

  try {
    const res = await fetcher(
      `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(accountSid)}/Messages.json`,
      {
        method: "POST",
        headers: {
          Authorization: `Basic ${basic}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: form.toString(),
      }
    );

    const data = (await res.json()) as { sid?: string; message?: string };
    if (!res.ok || !data.sid) {
      return {
        configured: true,
        accepted: false,
        providerName: "twilio",
        providerMessageId: null,
        error: data.message ?? `SMS provider rejected request (HTTP ${res.status})`,
      };
    }

    return {
      configured: true,
      accepted: true,
      providerName: "twilio",
      providerMessageId: data.sid,
    };
  } catch (err) {
    return {
      configured: true,
      accepted: false,
      providerName: "twilio",
      providerMessageId: null,
      error: err instanceof Error ? err.message : "SMS network error",
    };
  }
}
