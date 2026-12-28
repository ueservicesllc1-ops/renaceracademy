# Academic Operations & Class Management — Renacer Music Academy (Phase 12)

## 1. Configurable Academic Policies (`/admin/academic-policies` & `academicPolicies`)
- **Class Durations**: Default duration (e.g., 60 min) and allowed duration list (e.g., 30, 45, 60, 90, 120 min) enforced server-side during schedule creation.
- **Capacity Caps**: Default max students per class group and hard institutional capacity cap.
- **Absence, Cancellation & Rescheduling Policies**: Absence alert threshold, cancellation notice hours, and rescheduling deadline hours validated via `validateRescheduleDeadline`.
- **Makeup Eligibility & Limits**: Configurable eligible attendance statuses (default `excused`), eligible session statuses (default `cancelled`), maximum makeups per academic period, and request expiration window in days.

## 2. Scheduling Integrity
- **Teacher & Classroom Double-Booking Prevention**: `createScheduleAuthorized` validates teacher availability, duration policy, and active schedule conflicts inside a Firestore transaction (`db.runTransaction`).
- **Student Schedule Overlap Prevention**: `assignStudentToClassAuthorized` checks active schedules across all of the student's enrolled classes using `detectStudentScheduleOverlap` before committing placement.
- **Institutional Holidays & Blackout Dates (`/admin/academic-calendar`)**: Active `academicCalendarEvents` with `blocksRegularClasses === true` are automatically excluded during recurring session generation (`generateRecurringSessionDatesExcludingBlackouts`).
- **Teacher Availability & Substitute Coverage (`/teacher/availability`, `POST /api/admin/class-sessions/[id]/substitute`)**: Substitute assignments validate teacher status, availability windows, blocked dates, and overlapping sessions transactionally without overwriting `classGroup.teacherId`.

## 3. Class Execution Records (`POST /api/teacher/sessions/[id]/execution`)
- Primary teachers, assigned substitute teachers, and authorized academic administrators record whether each session was `completed` or `cancelled` (requiring a minimum 5-character `cancellationReason` when cancelled).
- Captures lesson content covered, assigned homework, recommended practice, teacher notes, and per-student observations (`studentObservations`) while preserving historical records and appending `session.execution_recorded` to `auditLogs`.

## 4. Waitlists, Makeups, Onboarding Bridge & Practice Logs
- **Waitlist & Seat Promotion (`classWaitlists`)**: Ordered queue for full class groups with audited promotion into `classAssignments` (enforcing capacity and student overlap rules).
- **Makeup Workflow (`/student/makeup-requests`, `/admin/makeup-requests`)**: Enforces institutional eligibility, period caps, and expiration windows with coordinator review and idempotent notifications.
- **Onboarding Placement Bridge**: Assigning a student to a class group automatically marks their `studentOnboarding` `class_assigned` task complete with audit attribution.
- **Student Practice Logs (`/student/practice-log`, `/api/teacher/practice-logs`)**: Students log practice duration and focus areas; assigned teachers provide constructive feedback.

## 5. Operational Reporting (`/admin/academic-operations` & `/api/admin/academic-operations/reports`)
Derived strictly from live Firestore collections via `computeOperationalReports`:
- Attendance statistics (present, late, absent, excused, rate %, sessions missing attendance).
- Teacher teaching activity (completed sessions, cancelled sessions, substitute sessions taught, total teaching minutes).
- Student participation (active class assignments, practice logs, total and average practice minutes).
- Cancelled and makeup class metrics.
- Academic period operational filtering (`?academicPeriodId=...`).
