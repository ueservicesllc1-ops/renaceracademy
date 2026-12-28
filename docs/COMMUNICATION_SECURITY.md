# Communication Security & Cron Authentication (Phase 10.1)

## Endpoint & Cron Protection
- `/api/cron/notification-worker` and `/api/cron/publish-announcements` require `Authorization: Bearer <CRON_SECRET>` validated via constant-time comparison (`verifyBearerCronSecret`), returning `503` when `CRON_SECRET` is unconfigured and `401` on invalid tokens.
- `/api/conversations` and `/api/conversations/[id]/messages` verify session auth, granular permissions (`conversations:read`, `messages:send`), participant membership, and `canInitiateConversation` role-relationship rules on every request.
- All 8 Phase 10 collections enforce `allow write: if false` on client SDKs in `firestore.rules`.
- Email, SMS, and Cron secrets remain strictly server-side in `src/lib/env.ts` and are never exposed to the browser.
