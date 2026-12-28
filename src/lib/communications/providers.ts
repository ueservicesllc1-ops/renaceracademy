import { getServerEmailEnv, getServerSmsEnv } from "@/lib/env";

type FetchFn = typeof fetch;

export function isValidE164Phone(phone: string): boolean {
  return /^\+[1-9]\d{7,14}$/.test(phone.trim());
}

/**
 * Server-side Email provider adapter (Resend REST API compatible).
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
  const env = getServerEmailEnv();
  const apiKey = params.apiKeyOverride ?? env.config?.apiKey ?? "";
  const fromAddress = params.fromAddressOverride ?? env.config?.fromAddress ?? "";

  if (!apiKey || !fromAddress) {
    return {
      configured: false,
      accepted: false,
      providerName: "resend",
      providerMessageId: null,
      error: `Email provider is not configured (${env.missing.join(", ")})`,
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
