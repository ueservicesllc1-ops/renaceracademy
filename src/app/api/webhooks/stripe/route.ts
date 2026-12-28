import { NextRequest, NextResponse } from "next/server";
import { getServerStripeEnv } from "@/lib/env";
import { verifyStripeWebhookSignature } from "@/lib/finance/providers";
import { processProviderWebhookPayment } from "@/lib/db/repositories/finance.repository";

export async function POST(request: NextRequest) {
  const env = getServerStripeEnv();
  if (!env.configured || !env.config) {
    return NextResponse.json(
      { error: "Stripe webhook secret is not configured" },
      { status: 503 }
    );
  }

  const rawBody = await request.text();
  const sigHeader = request.headers.get("stripe-signature") ?? "";
  const verification = verifyStripeWebhookSignature({
    payload: rawBody,
    signatureHeader: sigHeader,
    webhookSecret: env.config.webhookSecret,
  });

  if (!verification.valid) {
    return NextResponse.json(
      { error: verification.error ?? "Invalid Stripe webhook signature" },
      { status: 400 }
    );
  }

  try {
    const event = JSON.parse(rawBody) as {
      id: string;
      type: string;
      data?: {
        object?: {
          id?: string;
          payment_intent?: string;
          amount_total?: number;
          payment_status?: string;
          metadata?: { invoiceId?: string };
        };
      };
    };

    if (
      event.type === "checkout.session.completed" &&
      event.data?.object?.payment_status === "paid" &&
      event.data.object.metadata?.invoiceId &&
      typeof event.data.object.amount_total === "number"
    ) {
      const outcome = await processProviderWebhookPayment({
        provider: "stripe",
        providerEventId: event.id,
        eventType: event.type,
        invoiceId: event.data.object.metadata.invoiceId,
        amountCents: event.data.object.amount_total,
        providerReference:
          event.data.object.payment_intent ?? event.data.object.id ?? event.id,
        providerMode: env.mode,
      });

      return NextResponse.json({ received: true, ...outcome });
    }

    return NextResponse.json({ received: true, ignored: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Webhook processing error" },
      { status: 500 }
    );
  }
}
