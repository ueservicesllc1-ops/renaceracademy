# Financial Architecture (Hardened — Phase 09.1)

## Core Accounting & Concurrency Invariants
1. **Integer Cents Storage**: All monetary fields (`amountCents`, `totalCents`, `outstandingBalanceCents`) are stored in integer cents.
2. **Server-Only Financial Ledgers**: All 15 financial Firestore collections (including `billingRuns`) deny direct client writes (`allow write: if false`).
3. **Single-Transaction Webhook Settlement**: `processProviderWebhookPayment` checks `paymentEvents/{provider}_{eventId}`, creates the immutable `payments` document, and updates `invoices` inside one atomic Firestore transaction so concurrent duplicate webhook deliveries cannot double-count collections.
4. **Confirmed Revenue Separation**: Reports count strictly verified, confirmed payments (`status === "confirmed" || "refunded"` with `verificationStatus === "verified"`) and strictly `status === "confirmed"` refunds. Unverified Zelle proofs, failed/cancelled attempts, and pending refunds never alter collected revenue.
5. **Student vs Responsible Payer**: `billingAccounts` and `invoices` explicitly distinguish `studentId`, `responsiblePayerUid`, and `authorizedParentUids`.
