# Scheduling System — RENACER MUSIC ACADEMY

## Routes & Endpoints
- `/admin/schedules` (Weekly Calendar + List views, filters, conflict feedback)
- `GET`, `POST`, `PATCH /api/admin/schedules` (`schedules:read`, `schedules:write`)

## Time-Zone & Conflict Rules (`src/lib/operations/scheduling.ts`)
- Schedules default to the institutional `timeZone` configured in `institutionConfig/default` (e.g., `America/New_York`).
- Generated sessions store both local display times (`startTime`/`endTime`/`timeZone`) and accurate UTC ISO timestamps (`startUtc`/`endUtc`) via `localDateTimeToUtcIso`.
- `detectScheduleConflict` blocks:
  - **Teacher double-booking** (`teacher_conflict`) across overlapping days, dates, and times.
  - **Physical classroom conflicts** (`classroom_conflict`) for in-person and hybrid classes.
  - **Duplicate schedules** (`duplicate_schedule`).
- Online classes do not require a physical classroom.
