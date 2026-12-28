# Class Sessions & Idempotent Generation — RENACER MUSIC ACADEMY

## Routes & Endpoints
- `/admin/class-sessions`
- `GET`, `POST`, `PATCH /api/admin/class-sessions` (`sessions:read`, `sessions:write`)

## Idempotent Generation (`src/lib/db/repositories/sessions.repository.ts`)
- `generateRecurringSessionDates` clamps output strictly to the intersection of the schedule's `[startDate, endDate]` and the requested `[rangeStart, rangeEnd]`.
- Every recurring session uses a deterministic Firestore document ID: `${scheduleId}_${YYYY-MM-DD}`. Running generation repeatedly skips existing IDs (`skippedExistingCount`), guaranteeing zero duplicates.
- Sessions are never automatically marked completed; cancellations and reschedules create in-app Firestore notifications in `notifications` (external email/SMS delivery pending).
