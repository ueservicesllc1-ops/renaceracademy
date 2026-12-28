# Zelle Manual Payment Workflow

## Verification Policy
1. Student or authorized parent views configured institutional Zelle instructions (stored in `financialSettings/default`, never hardcoded or invented).
2. Submits transfer reference, sender name, transfer date, and optional receipt filename metadata via `POST /api/payments/zelle`.
3. Submission is created in `paymentSubmissions` with `status: "pending"`. **Submitting proof never confirms payment.**
4. An administrator with `payments:verify` compares against external institutional bank records and approves or rejects via `/admin/finance/payments` (`POST /api/admin/finance/payments`).
5. Only upon explicit approval does a Firestore transaction record an immutable confirmed `payments` document and reduce the invoice's `outstandingBalanceCents`.
6. Both approval (`zelle.verified`) and rejection (`zelle.rejected`) are audit-logged and notify the payer in-app.
