# Stripe Integration (Hardened — Phase 09.1)

## Checkout, Webhook Verification & Refunds
- **Checkout**: `POST /api/payments/checkout` (`provider: "stripe"`) creates a Stripe-hosted Checkout Session server-side. Card numbers/CVVs never touch Renacer servers.
- **Webhook Verification**: `POST /api/webhooks/stripe` verifies `Stripe-Signature` (`t=...,v1=...`) via HMAC-SHA256 with constant-time comparison (`verifyStripeWebhookSignature`) and replay tolerance window (300s), then settles the invoice inside a single atomic Firestore transaction keyed by `paymentEvents/stripe_{eventId}`.
- **Provider-Aware Refunds**: `executeStripeRefund` executes `POST https://api.stripe.com/v1/refunds` referencing the original `payment_intent` with an `Idempotency-Key` header. Local refund status maps strictly from Stripe's response (`succeeded` → `confirmed`, `pending` → `pending`, `canceled` → `cancelled`, error → `failed`). Only `confirmed` refunds reduce invoice paid balances.

## Required Environment Variables (Server-Only)
`STRIPE_MODE` (`sandbox` or `live`), `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`.

## Deployment & Testing Status
Implemented and unit-tested locally. Sandbox/live Stripe credentials and webhook endpoint registration are pending external configuration.
