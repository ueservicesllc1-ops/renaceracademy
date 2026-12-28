# Subject Management — RENACER MUSIC ACADEMY

## Routes & Endpoints
- `/admin/subjects`, `/admin/subjects/[id]`
- `GET`, `POST /api/admin/subjects` (`subjects:read`, `subjects:write`)
- `GET`, `PATCH /api/admin/subjects/[id]`

## Transversal Music Theory Rule
- Subjects support `isTransversalTheory: boolean` so music theory, harmony, ear training, rhythm, and reading can be integrated into any of the six official programs at any academic level.
- Creating a subject tied to a standalone `music_theory` program is rejected server-side (`INVALID_PROGRAM_SCOPE`).
- Duplicate subject codes are rejected (`DUPLICATE_SUBJECT_CODE`).
