# Institutional Announcements & Scheduled Publication (Phase 10.1)

## Automatic Scheduled Publication
Implemented in `src/lib/communications/announcement-scheduler.ts` and `/api/cron/publish-announcements` (`*/15 * * * *` in `vercel.json`).

### Execution Guarantees
- Evaluates `status === "scheduled"` announcements inside Firestore transactions (`evaluateScheduledAnnouncement`) so concurrent cron runs cannot double-publish.
- Announcements whose `expiresAt <= now` are transitioned directly to `expired` without ever being published or generating notifications.
- Due announcements (`scheduledFor <= now`) transition to `published`, record `publishedAt`, write `announcement.published` audit logs, and generate audience-targeted Spanish/English notifications using deterministic idempotency keys (`ann_pub_{announcementId}_{recipientUid}`) preventing duplicates.
- Archived, draft, and already-published announcements are never re-published.
