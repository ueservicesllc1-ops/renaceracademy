# Role & Permission Matrix — RENACER MUSIC ACADEMY

Implemented in `src/lib/auth/roles.ts`, `src/lib/auth/permissions.ts`, and enforced server-side in `src/lib/auth/server-auth.ts`.

## Official 8 Roles & Portal Routing

| Role | Default Portal | Public Registration Allowed | Privileged Role Management | Finance Write |
| --- | --- | --- | --- | --- |
| `super_admin` | `/admin` (all portals) | No | Yes | Yes |
| `general_director` | `/admin` | No | No | Yes |
| `academic_director` | `/admin` | No | No | No |
| `admin_staff` | `/admin` | No | No | No |
| `academic_coordinator` | `/admin` | No | No | No |
| `teacher` | `/teacher` | No | No | No |
| `student` | `/student` | Yes | No | No |
| `parent` | `/parent` | Yes | No | No |

## Server-Side Authorization Utilities (`src/lib/auth/server-auth.ts`)
- `getAuthenticatedUser()` / `getAuthenticatedUserRole()`
- `checkUserPermission(user, permission)`
- `requireAuth()`, `requireRoles(roles)`, `requirePermission(permission)`
- `assertStudentOwnership(user, studentId)`
- `assertParentChildAccess(user, studentId)`
- `assertTeacherStudentAccess(user, studentId)`
- `evaluatePortalAccess(portal)` (enforced in all 4 platform `layout.tsx` files)
