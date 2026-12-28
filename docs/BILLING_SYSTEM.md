# Recurring Monthly Billing System (Phase 09.1)

## Automated Monthly Invoice Generation
Implemented in `src/lib/finance/recurring-billing.ts`, `/api/cron/monthly-billing`, `/api/admin/finance/billing-runs`, and `vercel.json`.

### Execution Rules
- Evaluates only `status === "active"` schedules in `billingSchedules` (skips `paused` and `cancelled`).
- Preserves historical pricing by reading `billingAccounts.agreedPricingSnapshot.monthlyTuitionCents` when present.
- Automatically applies active `studentDiscountAssignments` valid for the target `YYYY-MM` period.
- Uses deterministic Firestore document IDs (`inv_rec_{scheduleId}_{billingPeriod}`) inside a Firestore transaction (`tx.get(invoiceRef)`): concurrent cron runs or retries cannot generate duplicate invoices.
- Persists every run's outcome, generated invoice IDs, duplicate skips, and per-schedule failures in `billingRuns` and writes an immutable `billing_run.executed` audit log.
- Supports safe administrative inspection (`GET /api/admin/finance/billing-runs`) and selective retry of failed schedule IDs (`POST /api/admin/finance/billing-runs` with `retryScheduleIds`).
- **Never** automatically charges a payment method without an explicit configured payment mandate.

## Vercel Cron Deployment Requirements
- `vercel.json` configures `0 6 1 * *` (06:00 UTC on the 1st of each month) targeting `/api/cron/monthly-billing`.
- Configure `CRON_SECRET` (minimum 16 random characters) in Vercel Project Environment Variables.
- The endpoint verifies `Authorization: Bearer <CRON_SECRET>` using constant-time comparison (`verifyBearerCronSecret`) and returns `503` if `CRON_SECRET` is not configured.
