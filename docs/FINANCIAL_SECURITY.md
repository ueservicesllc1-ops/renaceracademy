# Financial Security & RBAC (Hardened — Phase 09.1)

## Security Review Verification
- **Authentication & Granular Permissions**: Every `/api/admin/finance/*` route verifies session cookie, account status, and granular permission (`finance:read`, `invoices:read/write`, `payments:read/verify/refund`, `tuition:manage`, `discounts:manage`, `scholarships:manage`, `finance_reports:read`, `finance_settings:manage`).
- **Student & Parent Privacy**: `/api/payments/checkout` and `/api/payments/zelle` verify student ownership or `assertParentChildAccess` for linked children. Payers and students remain distinct fields (`studentId` vs `responsiblePayerUid`).
- **No Client-Controlled Payment Confirmation**: Browser requests can only initiate Stripe/PayPal checkout or submit `pending` Zelle proofs. Confirmed payments are written exclusively by verified webhooks or `payments:verify` admins.
- **Server-Only Ledgers**: All 15 financial Firestore collections (including `billingRuns`) enforce `allow write: if false` in `firestore.rules`.
- **Cron & Webhook Authentication**: `/api/cron/monthly-billing` enforces constant-time `Authorization: Bearer <CRON_SECRET>`; `/api/webhooks/stripe` enforces HMAC-SHA256 signature verification; `/api/webhooks/paypal` enforces official PayPal `verify-webhook-signature` API verification.
- **Secret Isolation**: Stripe, PayPal, and Cron secrets exist strictly in server environment variables (`src/lib/env.ts`) and are never stored in Firestore or sent to browsers.
