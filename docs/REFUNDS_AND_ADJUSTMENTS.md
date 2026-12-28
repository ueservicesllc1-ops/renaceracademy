# Refunds & Financial Adjustments (Hardened — Phase 09.1)

## Refund Lifecycle States
`requested` | `pending` | `confirmed` | `failed` | `cancelled`

## Provider-Aware Processing
- **Stripe**: Calls `POST /v1/refunds` with `Idempotency-Key`. Only `succeeded` (`confirmed`) updates invoice balances and `payment.refundedAmountCents`. Pending or failed Stripe refunds are persisted for visibility without altering collected revenue.
- **PayPal**: Calls `POST /v2/payments/captures/{captureId}/refund` with `PayPal-Request-Id`. Only `COMPLETED` (`confirmed`) updates invoice balances.
- **Zelle / Manual Payments**: Preserves the original confirmed payment and creates a separate manual refund record (`isManualRecord: true`, `providerConfirmed: false`, `providerMode: "manual"`). It is explicitly marked as an administratively recorded manual refund and never represented as an automatically verified bank reversal.

## Safeguards
- Restricted strictly to roles with `payments:refund` (`super_admin`, `general_director`).
- Duplicate refund requests are prevented via `idempotencyKey`.
- `validateRefundAmount` prevents refunding more than `originalPaymentCents - alreadyRefundedCents`.
- Original `payments.amountCents` is never overwritten; every refund writes a `refund.recorded` audit log.
