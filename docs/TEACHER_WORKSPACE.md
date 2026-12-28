# Teacher Workspace — RENACER MUSIC ACADEMY

## Routes & Endpoints
- `/teacher` (real-data daily overview: assigned classes, today's sessions, upcoming, pending attendance)
- `/teacher/classes` & `/teacher/classes/[id]` (assigned class groups, student roster, curriculum, published lessons)
- `/teacher/schedule` (weekly schedule)
- `/teacher/sessions` (individual session delivery workspace)
- `/teacher/attendance` (session attendance recording)
- APIs: `GET /api/teacher/operations`, `PATCH /api/teacher/sessions/[id]`

## Restrictions
- Teachers can only view classes, schedules, and sessions where `teacherId == user.uid`.
- Teachers can record `deliveryStatus`, `contentCovered`, `recommendedPractice`, and `teacherNotes` on their own sessions, but cannot modify institutional curricula or self-assign to classes.
- Formal grades and competency evaluations are deferred to future phases.
