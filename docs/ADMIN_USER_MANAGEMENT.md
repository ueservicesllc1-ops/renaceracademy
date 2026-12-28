# Institutional User Management — RENACER MUSIC ACADEMY

## Route
- `/admin/users` (`src/app/(platform)/admin/users/page.tsx`)

## API Endpoints
- `GET /api/admin/users` (`users:read`) — Search, role filter, status filter, cursor pagination
- `POST /api/admin/users/role` (`users:manage_privileged_roles`)
- `POST /api/admin/users/status` (`users:suspend`)

## Security Controls
- Server-side authorization enforces permissions independently of UI visibility.
- `updateUserRoleAuthorized` and `updateUserStatusAuthorized` check `countActiveSuperAdmins()` and block demoting, suspending, or disabling the **last active `super_admin`** (`LAST_SUPER_ADMIN`, HTTP `409`).
- Every role or status change synchronizes Firestore + Firebase Auth custom claims, revokes refresh tokens on suspension/deactivation, and writes an immutable `auditLogs` entry.
