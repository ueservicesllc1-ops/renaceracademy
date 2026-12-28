# Administration Dashboard — RENACER MUSIC ACADEMY

## Route
- `/admin` (`src/app/(platform)/admin/page.tsx`)

## Data Source & API
- Server repository: `getAdminDashboardOverview(user)` in `src/lib/db/repositories/dashboard.repository.ts`
- API endpoint: `GET /api/admin/overview` (`requireRoles(ADMIN_PORTAL_ROLES)`)

## Real Firestore Metrics Displayed (Zero Invented Numbers)
- Total Registered Students (`students` count)
- Active Students (`students` where `accountStatus == "active"`)
- Pending Admissions (`admissions` where `status == "pending_review"`)
- Suspended Students (`students` where `accountStatus == "suspended"`)
- Total Registered Teachers (`teachers` count)
- Active Teachers (`teachers` where `employmentStatus == "active"`)
- Active Academic Programs (`programs` where `status == "active"`)
- Current Active Enrollments (`enrollments` where `enrollmentStatus == "active"`)

## Permissions & Activity
- Recent institutional activity is queried from `auditLogs` **only** when the authenticated user holds `audit_logs:read` (`super_admin`, `general_director`).
- Quick actions and sidebar items dynamically respect each role's permissions.
