import crypto from "crypto";
import { getServerPayPalEnv, getServerStripeEnv } from "@/lib/env";
import type { RefundStatus } from "@/lib/db/finance-models";

type FetchFn = typeof fetch;

/**
 * Constant-time bearer secret check for scheduled cron endpoints.
 */
export function verifyBearerCronSecret(
  authorizationHeader: string | null,
  expectedSecret: string
): boolean {
  if (!authorizationHeader || !authorizationHeader.startsWith("Bearer ")) {
    return false;
  }
  const provided = authorizationHeader.slice("Bearer ".length).trim();
  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(expectedSecret, "utf8");
  if (a.length !== b.length || a.length === 0) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Verifies a Stripe `Stripe-Signature` header using HMAC-SHA256 and constant-time comparison.
 */
export function verifyStripeWebhookSignature(params: {
  payload: string;
  signatureHeader: string;
  webhookSecret: string;
  toleranceSeconds?: number;
  nowUnixSeconds?: number;
}): { valid: boolean; error?: string } {
  const parts = params.signatureHeader.split(",").map((p) => p.trim());
  const timestampPart = parts.find((p) => p.startsWith("t="));
  const v1Signatures = parts
    .filter((p) => p.startsWith("v1="))
    .map((p) => p.slice(3));

  if (!timestampPart || v1Signatures.length === 0) {
    return { valid: false, error: "Malformed Stripe-Signature header" };
  }

  const timestamp = Number(timestampPart.slice(2));
  if (!Number.isFinite(timestamp)) {
    return { valid: false, error: "Invalid Stripe signature timestamp" };
  }

  const now = params.nowUnixSeconds ?? Math.floor(Date.now() / 1000);
  const tolerance = params.toleranceSeconds ?? 300;
  if (Math.abs(now - timestamp) > tolerance) {
    return {
      valid: false,
      error: "Stripe webhook timestamp outside tolerance window",
    };
  }

  const signedPayload = `${timestamp}.${params.payload}`;
  const expected = crypto
    .createHmac("sha256", params.webhookSecret)
    .update(signedPayload, "utf8")
    .digest("hex");

  const expectedBuf = Buffer.from(expected, "hex");
  const matched = v1Signatures.some((sig) => {
    try {
      const sigBuf = Buffer.from(sig, "hex");
      return (
        sigBuf.length === expectedBuf.length &&
        crypto.timingSafeEqual(sigBuf, expectedBuf)
      );
    } catch {
      return false;
    }
  });

  if (!matched) {
    return { valid: false, error: "Stripe webhook signature mismatch" };
  }
  return { valid: true };
}

/**
 * Initiates a Stripe-hosted Checkout Session server-side using the Stripe REST API.
 * Never exposes secret keys to the browser and never stores card details.
 */
export async function createStripeCheckoutSession(params: {
  invoiceId: string;
  invoiceNumber: string;
  studentId: string;
  amountCents: number;
  currency: string;
  successUrl: string;
  cancelUrl: string;
  fetchImpl?: FetchFn;
}): Promise<{
  configured: boolean;
  mode: "sandbox" | "live";
  sessionId: string | null;
  checkoutUrl: string | null;
  error?: string;
}> {
  const env = getServerStripeEnv();
  if (!env.configured || !env.config) {
    return {
      configured: false,
      mode: env.mode,
      sessionId: null,
      checkoutUrl: null,
      error: `Stripe is not configured (${env.missing.join(", ")})`,
    };
  }

  const fetcher = params.fetchImpl ?? fetch;
  const body = new URLSearchParams({
    mode: "payment",
    success_url: params.successUrl,
    cancel_url: params.cancelUrl,
    "line_items[0][price_data][currency]": params.currency.toLowerCase(),
    "line_items[0][price_data][product_data][name]": `Renacer Music Academy Invoice ${params.invoiceNumber}`,
    "line_items[0][price_data][unit_amount]": String(params.amountCents),
    "line_items[0][quantity]": "1",
    "metadata[invoiceId]": params.invoiceId,
    "metadata[studentId]": params.studentId,
  });

  const res = await fetcher("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.config.secretKey}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: body.toString(),
  });

  const data = (await res.json()) as {
    id?: string;
    url?: string;
    error?: { message?: string };
  };
  if (!res.ok || !data.id || !data.url) {
    return {
      configured: true,
      mode: env.mode,
      sessionId: null,
      checkoutUrl: null,
      error: data.error?.message ?? "Stripe Checkout session creation failed",
    };
  }

  return {
    configured: true,
    mode: env.mode,
    sessionId: data.id,
    checkoutUrl: data.url,
  };
}

/**
 * Executes a server-side Stripe refund via `POST /v1/refunds` with Idempotency-Key.
 * Maps actual Stripe refund status to institutional RefundStatus without fabricating confirmation.
 */
export async function executeStripeRefund(params: {
  paymentIntentId: string;
  amountCents: number;
  reason: string;
  idempotencyKey: string;
  secretKeyOverride?: string;
  modeOverride?: "sandbox" | "live";
  fetchImpl?: FetchFn;
}): Promise<{
  configured: boolean;
  mode: "sandbox" | "live";
  status: RefundStatus;
  providerRefundId: string | null;
  providerStatus: string | null;
  providerConfirmed: boolean;
  error?: string;
}> {
  const env = getServerStripeEnv();
  const secretKey = params.secretKeyOverride ?? env.config?.secretKey ?? "";
  const mode = params.modeOverride ?? env.mode;

  if (!secretKey) {
    return {
      configured: false,
      mode,
      status: "failed",
      providerRefundId: null,
      providerStatus: null,
      providerConfirmed: false,
      error: `Stripe is not configured (${env.missing.join(", ")})`,
    };
  }

  const fetcher = params.fetchImpl ?? fetch;
  const body = new URLSearchParams({
    payment_intent: params.paymentIntentId,
    amount: String(params.amountCents),
    "metadata[reason]": params.reason.slice(0, 450),
  });

  try {
    const res = await fetcher("https://api.stripe.com/v1/refunds", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${secretKey}`,
        "Content-Type": "application/x-www-form-urlencoded",
        "Idempotency-Key": params.idempotencyKey,
      },
      body: body.toString(),
    });

    const data = (await res.json()) as {
      id?: string;
      status?: string;
      error?: { message?: string };
    };

    if (!res.ok || !data.id) {
      return {
        configured: true,
        mode,
        status: "failed",
        providerRefundId: null,
        providerStatus: data.status ?? "error",
        providerConfirmed: false,
        error: data.error?.message ?? `Stripe refund failed (HTTP ${res.status})`,
      };
    }

    const mappedStatus: RefundStatus =
      data.status === "succeeded"
        ? "confirmed"
        : data.status === "pending" || data.status === "requires_action"
          ? "pending"
          : data.status === "canceled"
            ? "cancelled"
            : "failed";

    return {
      configured: true,
      mode,
      status: mappedStatus,
      providerRefundId: data.id,
      providerStatus: data.status ?? null,
      providerConfirmed: mappedStatus === "confirmed",
    };
  } catch (err) {
    return {
      configured: true,
      mode,
      status: "failed",
      providerRefundId: null,
      providerStatus: "network_error",
      providerConfirmed: false,
      error: err instanceof Error ? err.message : "Stripe network error",
    };
  }
}

export async function getPayPalAccessToken(params?: {
  clientIdOverride?: string;
  clientSecretOverride?: string;
  apiBaseUrlOverride?: string;
  modeOverride?: "sandbox" | "live";
  fetchImpl?: FetchFn;
}): Promise<{
  configured: boolean;
  mode: "sandbox" | "live";
  token: string | null;
  apiBaseUrl: string | null;
  error?: string;
}> {
  const env = getServerPayPalEnv();
  const clientId = params?.clientIdOverride ?? env.config?.clientId ?? "";
  const clientSecret =
    params?.clientSecretOverride ?? env.config?.clientSecret ?? "";
  const apiBaseUrl =
    params?.apiBaseUrlOverride ?? env.config?.apiBaseUrl ?? null;
  const mode = params?.modeOverride ?? env.mode;

  if (!clientId || !clientSecret || !apiBaseUrl) {
    return {
      configured: false,
      mode,
      token: null,
      apiBaseUrl: null,
      error: `PayPal is not configured (${env.missing.join(", ")})`,
    };
  }

  const fetcher = params?.fetchImpl ?? fetch;
  const basic = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");

  try {
    const res = await fetcher(`${apiBaseUrl}/v1/oauth2/token`, {
      method: "POST",
      headers: {
        Authorization: `Basic ${basic}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: "grant_type=client_credentials",
    });
    const data = (await res.json()) as {
      access_token?: string;
      error_description?: string;
    };
    if (!res.ok || !data.access_token) {
      return {
        configured: true,
        mode,
        token: null,
        apiBaseUrl,
        error: data.error_description ?? "PayPal OAuth token request failed",
      };
    }

    return {
      configured: true,
      mode,
      token: data.access_token,
      apiBaseUrl,
    };
  } catch (err) {
    return {
      configured: true,
      mode,
      token: null,
      apiBaseUrl,
      error: err instanceof Error ? err.message : "PayPal OAuth network error",
    };
  }
}

/**
 * Creates a PayPal Orders v2 checkout order server-side.
 */
export async function createPayPalOrder(params: {
  invoiceId: string;
  invoiceNumber: string;
  amountCents: number;
  currency: string;
  returnUrl: string;
  cancelUrl: string;
  fetchImpl?: FetchFn;
}): Promise<{
  configured: boolean;
  mode: "sandbox" | "live";
  orderId: string | null;
  approveUrl: string | null;
  error?: string;
}> {
  const auth = await getPayPalAccessToken({ fetchImpl: params.fetchImpl });
  if (!auth.configured || !auth.token || !auth.apiBaseUrl) {
    return {
      configured: auth.configured,
      mode: auth.mode,
      orderId: null,
      approveUrl: null,
      error: auth.error,
    };
  }

  const fetcher = params.fetchImpl ?? fetch;
  const res = await fetcher(`${auth.apiBaseUrl}/v2/checkout/orders`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${auth.token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      intent: "CAPTURE",
      purchase_units: [
        {
          reference_id: params.invoiceId,
          custom_id: params.invoiceId,
          description: `Renacer Music Academy Invoice ${params.invoiceNumber}`,
          amount: {
            currency_code: params.currency.toUpperCase(),
            value: (params.amountCents / 100).toFixed(2),
          },
        },
      ],
      application_context: {
        return_url: params.returnUrl,
        cancel_url: params.cancelUrl,
      },
    }),
  });

  const data = (await res.json()) as {
    id?: string;
    links?: Array<{ rel: string; href: string }>;
    message?: string;
  };
  const approveUrl =
    data.links?.find((l) => l.rel === "approve")?.href ?? null;

  if (!res.ok || !data.id || !approveUrl) {
    return {
      configured: true,
      mode: auth.mode,
      orderId: null,
      approveUrl: null,
      error: data.message ?? "PayPal order creation failed",
    };
  }

  return {
    configured: true,
    mode: auth.mode,
    orderId: data.id,
    approveUrl,
  };
}

/**
 * Validates required PayPal webhook signature transmission headers before verification.
 */
export function hasRequiredPayPalWebhookHeaders(headers: Headers): boolean {
  return Boolean(
    headers.get("paypal-transmission-id") &&
      headers.get("paypal-transmission-time") &&
      headers.get("paypal-transmission-sig") &&
      headers.get("paypal-cert-url") &&
      headers.get("paypal-auth-algo")
  );
}

/**
 * Official PayPal webhook signature verification via `POST /v1/notifications/verify-webhook-signature`.
 * Strictly requires all 5 transmission headers, a configured webhook ID, exact parsed webhook_event,
 * HTTP 200 response from PayPal, and `verification_status === "SUCCESS"`.
 */
export async function verifyPayPalWebhookSignature(params: {
  rawBody: string;
  headers: Headers;
  webhookIdOverride?: string;
  clientIdOverride?: string;
  clientSecretOverride?: string;
  apiBaseUrlOverride?: string;
  modeOverride?: "sandbox" | "live";
  fetchImpl?: FetchFn;
}): Promise<{ valid: boolean; error?: string; verificationStatus?: string }> {
  if (!hasRequiredPayPalWebhookHeaders(params.headers)) {
    return { valid: false, error: "Missing required PayPal signature headers" };
  }

  const env = getServerPayPalEnv();
  const webhookId = (params.webhookIdOverride ?? env.config?.webhookId ?? "").trim();
  if (!webhookId) {
    return { valid: false, error: "PayPal webhook ID is not configured" };
  }

  let webhookEvent: unknown;
  try {
    webhookEvent = JSON.parse(params.rawBody);
  } catch {
    return { valid: false, error: "Malformed PayPal webhook JSON payload" };
  }

  const auth = await getPayPalAccessToken({
    clientIdOverride: params.clientIdOverride,
    clientSecretOverride: params.clientSecretOverride,
    apiBaseUrlOverride: params.apiBaseUrlOverride,
    modeOverride: params.modeOverride,
    fetchImpl: params.fetchImpl,
  });

  if (!auth.configured || !auth.token || !auth.apiBaseUrl) {
    return {
      valid: false,
      error: auth.error ?? "Unable to authenticate with PayPal verification API",
    };
  }

  const fetcher = params.fetchImpl ?? fetch;
  try {
    const res = await fetcher(
      `${auth.apiBaseUrl}/v1/notifications/verify-webhook-signature`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${auth.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          auth_algo: params.headers.get("paypal-auth-algo"),
          cert_url: params.headers.get("paypal-cert-url"),
          transmission_id: params.headers.get("paypal-transmission-id"),
          transmission_sig: params.headers.get("paypal-transmission-sig"),
          transmission_time: params.headers.get("paypal-transmission-time"),
          webhook_id: webhookId,
          webhook_event: webhookEvent,
        }),
      }
    );

    if (!res.ok) {
      return {
        valid: false,
        error: `PayPal verification endpoint rejected request (HTTP ${res.status})`,
      };
    }

    const data = (await res.json()) as { verification_status?: string };
    if (data.verification_status !== "SUCCESS") {
      return {
        valid: false,
        verificationStatus: data.verification_status ?? "FAILURE",
        error: `PayPal webhook signature verification failed (${data.verification_status ?? "FAILURE"})`,
      };
    }

    return { valid: true, verificationStatus: "SUCCESS" };
  } catch (err) {
    return {
      valid: false,
      error:
        err instanceof Error
          ? err.message
          : "PayPal webhook verification network error",
    };
  }
}

/**
 * Executes a server-side PayPal capture refund via `POST /v2/payments/captures/{captureId}/refund`
 * with `PayPal-Request-Id` idempotency protection.
 */
export async function executePayPalRefund(params: {
  captureId: string;
  amountCents: number;
  currency: string;
  reason: string;
  idempotencyKey: string;
  clientIdOverride?: string;
  clientSecretOverride?: string;
  apiBaseUrlOverride?: string;
  modeOverride?: "sandbox" | "live";
  fetchImpl?: FetchFn;
}): Promise<{
  configured: boolean;
  mode: "sandbox" | "live";
  status: RefundStatus;
  providerRefundId: string | null;
  providerStatus: string | null;
  providerConfirmed: boolean;
  error?: string;
}> {
  const auth = await getPayPalAccessToken({
    clientIdOverride: params.clientIdOverride,
    clientSecretOverride: params.clientSecretOverride,
    apiBaseUrlOverride: params.apiBaseUrlOverride,
    modeOverride: params.modeOverride,
    fetchImpl: params.fetchImpl,
  });

  if (!auth.configured || !auth.token || !auth.apiBaseUrl) {
    return {
      configured: auth.configured,
      mode: auth.mode,
      status: "failed",
      providerRefundId: null,
      providerStatus: null,
      providerConfirmed: false,
      error: auth.error,
    };
  }

  const fetcher = params.fetchImpl ?? fetch;
  try {
    const res = await fetcher(
      `${auth.apiBaseUrl}/v2/payments/captures/${encodeURIComponent(params.captureId)}/refund`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${auth.token}`,
          "Content-Type": "application/json",
          "PayPal-Request-Id": params.idempotencyKey,
        },
        body: JSON.stringify({
          amount: {
            currency_code: params.currency.toUpperCase(),
            value: (params.amountCents / 100).toFixed(2),
          },
          note_to_payer: params.reason.slice(0, 255),
        }),
      }
    );

    const data = (await res.json()) as {
      id?: string;
      status?: string;
      message?: string;
    };

    if (!res.ok || !data.id) {
      return {
        configured: true,
        mode: auth.mode,
        status: "failed",
        providerRefundId: null,
        providerStatus: data.status ?? "ERROR",
        providerConfirmed: false,
        error: data.message ?? `PayPal refund failed (HTTP ${res.status})`,
      };
    }

    const mappedStatus: RefundStatus =
      data.status === "COMPLETED"
        ? "confirmed"
        : data.status === "PENDING"
          ? "pending"
          : data.status === "CANCELLED"
            ? "cancelled"
            : "failed";

    return {
      configured: true,
      mode: auth.mode,
      status: mappedStatus,
      providerRefundId: data.id,
      providerStatus: data.status ?? null,
      providerConfirmed: mappedStatus === "confirmed",
    };
  } catch (err) {
    return {
      configured: true,
      mode: auth.mode,
      status: "failed",
      providerRefundId: null,
      providerStatus: "NETWORK_ERROR",
      providerConfirmed: false,
      error: err instanceof Error ? err.message : "PayPal refund network error",
    };
  }
}
