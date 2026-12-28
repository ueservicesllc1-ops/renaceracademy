import { NextRequest, NextResponse } from "next/server";
import { getServerPayPalEnv } from "@/lib/env";
import { verifyPayPalWebhookSignature } from "@/lib/finance/providers";
import { processProviderWebhookPayment } from "@/lib/db/repositories/finance.repository";

export async function POST(request: NextRequest) {
  const env = getServerPayPalEnv();
  if (!env.configured || !env.config) {
    return NextResponse.json(
      { error: "PayPal webhook credentials are not configured" },
      { status: 503 }
    );
  }

  const rawBody = await request.text();
  const verification = await verifyPayPalWebhookSignature({
    rawBody,
    headers: request.headers,
  });

  if (!verification.valid) {
    // Log verification failure without exposing credentials or payment data
    console.warn("[PayPal Webhook] Verification failed:", {
      mode: env.mode,
      reason: verification.error ?? "unverified_signature",
      transmissionId: request.headers.get("paypal-transmission-id") ?? "missing",
    });
    return NextResponse.json(
      { error: verification.error ?? "PayPal webhook signature verification failed" },
      { status: 401 }
    );
  }

  try {
    const event = JSON.parse(rawBody) as {
      id?: string;
      event_type?: string;
      resource?: {
        id?: string;
        custom_id?: string;
        amount?: { value?: string };
      };
    };

    if (
      event.event_type === "PAYMENT.CAPTURE.COMPLETED" &&
      event.id &&
      event.resource?.custom_id &&
      event.resource.amount?.value
    ) {
      const amountCents = Math.round(Number(event.resource.amount.value) * 100);
      if (!Number.isFinite(amountCents) || amountCents <= 0) {
        return NextResponse.json(
          { error: "Invalid capture amount" },
          { status: 400 }
        );
      }

      const outcome = await processProviderWebhookPayment({
        provider: "paypal",
        providerEventId: event.id,
        eventType: event.event_type,
        invoiceId: event.resource.custom_id,
        amountCents,
        providerReference: event.resource.id ?? event.id,
        providerMode: env.mode,
      });

      return NextResponse.json({ received: true, ...outcome });
    }

    return NextResponse.json({ received: true, ignored: true });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "PayPal webhook processing error",
      },
      { status: 500 }
    );
  }
}
