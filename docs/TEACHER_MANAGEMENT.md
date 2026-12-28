# Teacher Management — RENACER MUSIC ACADEMY

## Routes
- `/admin/teachers` — Searchable, filterable, cursor-paginated faculty directory
- `/admin/teachers/new` — Administrator-only teacher registration
- `/admin/teachers/[id]` — Teacher profile, assigned programs, controlled editing, status management, audit history

## API Endpoints
- `GET /api/admin/teachers` (`teachers:read`)
- `POST /api/admin/teachers` (`teachers:write`, validated via `createTeacherSchema`)
- `GET /api/admin/teachers/[id]` (`teachers:read`)
- `PATCH /api/admin/teachers/[id]` (`teachers:write`, validated via `updateTeacherSchema`)

## Security & Business Rules
- Only `super_admin`, `general_director`, and `academic_director` hold `teachers:write`.
- The `teacher` role and custom claims are assigned exclusively on the server via Firebase Admin SDK (`createTeacherAuthorized`).
- No fabricated qualifications, biographies, or certifications are displayed.
