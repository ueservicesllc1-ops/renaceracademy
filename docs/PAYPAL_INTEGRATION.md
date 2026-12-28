# PayPal Integration (Hardened — Phase 09.1)

## Official Webhook Signature Verification
Header presence alone is **never** treated as proof of authenticity.

`POST /api/webhooks/paypal` calls `verifyPayPalWebhookSignature` (`src/lib/finance/providers.ts`), which:
1. Validates all 5 required PayPal transmission headers (`paypal-transmission-id`, `paypal-transmission-time`, `paypal-transmission-sig`, `paypal-cert-url`, `paypal-auth-algo`).
2. Validates that server-side `PAYPAL_WEBHOOK_ID` is configured.
3. Authenticates server-side via OAuth2 client credentials (`POST ${apiBaseUrl}/v1/oauth2/token`) using Sandbox (`api-m.sandbox.paypal.com`) or Live (`api-m.paypal.com`) strictly according to `PAYPAL_MODE`.
4. Submits the exact raw webhook JSON (`webhook_event`), configured `webhook_id`, and all 5 transmission headers to PayPal's official verification endpoint: `POST ${apiBaseUrl}/v1/notifications/verify-webhook-signature`.
5. Accepts the event **only** when PayPal returns HTTP 200 and `verification_status === "SUCCESS"`.
6. Rejects missing, malformed, invalid, or unverifiable signatures with HTTP `401` and logs a sanitized warning (no credentials or payment PII) without touching any invoice or payment record.
7. Processes verified `PAYMENT.CAPTURE.COMPLETED` events inside a single atomic Firestore transaction keyed by `paymentEvents/paypal_{eventId}` to prevent duplicates and replays.

## Provider-Aware Refunds
`executePayPalRefund` calls `POST ${apiBaseUrl}/v2/payments/captures/{captureId}/refund` with `PayPal-Request-Id` idempotency protection and maps PayPal's response (`COMPLETED` → `confirmed`, `PENDING` → `pending`, `CANCELLED` → `cancelled`, error → `failed`). Local balances are updated only on `confirmed`.

## Required Environment Variables (Server-Only)
`PAYPAL_MODE` (`sandbox` or `live`), `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET`, `PAYPAL_WEBHOOK_ID`.

## Deployment & Testing Status
Implemented and unit-tested locally with deterministic mock fetch tests covering valid signatures, invalid signatures, missing headers, empty webhook IDs, provider HTTP failures, and refunds. Live/Sandbox PayPal credentials and webhook registration are pending external configuration.
