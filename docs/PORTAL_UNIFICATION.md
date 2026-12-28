# Complete Family, Student & Faculty Portal Unification (Phase 15)

## 1. Zero-Placeholder Portal Coverage
Phase 15 eliminates all 12 remaining Phase 01 placeholder pages across Parent, Student, and Teacher portals using **zero new top-level Firestore collections**:
- **Parent Portal**: `/parent` (replaces `DashboardOverviewContent`), `/parent/my-children`, `/parent/academic-progress`, `/parent/attendance`, `/parent/schedules`, `/parent/payments`, and Child Selector upgrade on `/parent/documents`.
- **Student Portal**: `/student/my-academic-program`, `/student/my-classes`, `/student/my-schedule`, `/student/profile`.
- **Teacher Portal**: `/teacher/my-students`, `/teacher/assignments`.

## 2. Authoritative `GET /api/parent/overview` Response Contract
- Requires `parent` role and explicitly verified `guardianRelationships` (`guardianUserId == user.uid && verificationStatus == "verified"`).
- Returns:
  - `timeZone`: Institutional timezone (`America/New_York`).
  - `children[]`: Individual `ParentOverviewChildCard` objects per verified child—**never merging different children's grades, attendance, or financial balances into ambiguous totals**.
    - `financialSummary` is populated **only** when `isResponsiblePayer === true` or `user.uid` is authorized on `billingAccounts`; otherwise `null`.
  - `familyScheduleFeed[]`: Chronological upcoming sessions where every row is explicitly tagged with `studentId` and `studentName`, preserving substitute coverage, cancellations, reschedules, makeup sessions, and conditional online links.
  - `upcomingBlackouts[]`: Active `academicCalendarEvents` blocking regular classes.

## 3. Schedule Accuracy & Security Boundaries
- `sanitizeSessionForFamilyOrStudent` strips `teacherNotes` and `administrativeNotes`, exposes `onlineMeetingUrl` only for active `scheduled`/`confirmed` online or hybrid sessions, and preserves `substituteTeacherId`, `sessionType === "makeup"`, `cancelled` + `cancellationReason`, `rescheduled`, and `America/New_York`.
- `PATCH /api/student/profile` enforces a strict Zod allowlist (`phone`, `address`, `preferredLanguage`), rejecting any privilege-escalation fields and writing `student.profile_self_updated` to `auditLogs`.
- `GET /api/teacher/students` and `GET /api/teacher/assignments` isolate teachers strictly to their assigned `classGroups` and `assessments`, supporting 5-dimension roster filtering and 5-state assignment tracking (`not_submitted`, `awaiting_review`, `reviewed`, `returned_for_revision`, `graded_published`).

## 4. Firestore Composite Indexes (`firestore.indexes.json`)
Expanded from 3 to 18 verified `COLLECTION`-scope composite indexes mapped directly to real repository `.where()` + `.orderBy()` queries across `enrollments`, `users`, `auditLogs`, `admissions`, `attendance`, `classGroups`, `classAssignments`, `classSessions`, `guardianRelationships`, `invoices`, `certificates`, `mediaAssets`, and `notifications`. Deployment to Firebase cloud requires running `firebase deploy --only firestore:indexes`.
