# Email Notification Integration (Phase 10.1)

## Server-Side Resend Adapter & Worker Execution
- Executed both on-demand (`dispatchNotification`) and via the background worker (`/api/cron/notification-worker`) using `sendEmailViaProvider` (`Idempotency-Key` header, HTML + plain-text support).
- Delivery is marked `delivered`/`sent` **only** when Resend returns HTTP 2xx with a message ID.
- If `EMAIL_PROVIDER_API_KEY` or `EMAIL_FROM_ADDRESS` is not configured, queued email jobs remain `queued` awaiting configuration.

## Required Environment Variables (Server-Only)
`EMAIL_PROVIDER_API_KEY`, `EMAIL_FROM_ADDRESS`, `EMAIL_REPLY_TO_ADDRESS` (optional), `CRON_SECRET`.
