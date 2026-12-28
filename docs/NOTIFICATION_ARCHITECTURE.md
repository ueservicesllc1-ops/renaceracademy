# Notification Architecture & Delivery Worker (Phase 10.1)

## Background Delivery Worker (`notificationJobs`)
Implemented in `src/lib/communications/delivery-worker.ts` and scheduled via `/api/cron/notification-worker` (`*/5 * * * *` in `vercel.json`).

### Job Lifecycle States
`queued` → `processing` (with 120s lease) → `delivered` | `failed` (retry scheduled) | `permanently_failed` (after `maxAttempts`).

### Concurrency, Lease Recovery & Exponential Backoff
- Jobs are claimed inside a Firestore transaction (`evaluateJobClaimEligibility`) setting `claimedByWorkerId` and `leaseExpiresAt`. Concurrent workers cannot process the same job.
- Expired leases (`leaseExpiresAt <= now`) are safely recovered.
- Exponential backoff schedule: 60s → 300s (5m) → 900s (15m) → 3600s (1h), capping at `maxAttempts` (`permanently_failed`) to prevent infinite loops.
- Unconfigured external providers release the job back to `queued` without burning retry attempts and report `awaitingConfigurationCount`.
- Notification delivery failures never reverse academic or financial transactions.
