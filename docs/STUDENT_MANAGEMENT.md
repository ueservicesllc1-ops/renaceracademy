# Student Management — RENACER MUSIC ACADEMY

## Routes
- `/admin/students` — Searchable, filterable, cursor-paginated directory
- `/admin/students/new` — Student registration (Create & Invite or Link Existing Account)
- `/admin/students/[id]` — Complete student profile, enrollment history, audit history, and controlled status controls

## API Endpoints
- `GET /api/admin/students` (`students:read_all`)
- `POST /api/admin/students` (`students:write`, validated via `createStudentSchema`)
- `GET /api/admin/students/[id]` (`students:read_all`)
- `PATCH /api/admin/students/[id]` (`students:write`, validated via `updateStudentSchema`)

## Repository Methods (`src/lib/db/repositories/students.repository.ts`)
- `listStudents(options)` — Firestore filters + cursor pagination (`limit` + `startAfterId`)
- `getStudentById(studentId)` / `getStudentByUserId(userId)`
- `createStudentAuthorized(params)` — Prevents duplicate student profiles (`DUPLICATE_STUDENT`) and duplicate auth accounts (`DUPLICATE_ACCOUNT`); creates Firebase Auth account via Admin SDK with random password + generates a one-time password setup link; never stores passwords in Firestore; logs `student.created`.
- `updateStudentAuthorized(params)` — Syncs `users/{uid}` and custom claims when account status changes; revokes refresh tokens on suspension/deactivation; logs `student.updated`.

## Business Rules
- Permanent student deletion is disabled to preserve academic history.
