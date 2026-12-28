# Class Group & Assignment Management — RENACER MUSIC ACADEMY

## Routes & Endpoints
- `/admin/classes`, `/admin/classes/new`, `/admin/classes/[id]`
- `GET`, `POST /api/admin/classes` (`classes:read`, `classes:write`)
- `GET`, `PATCH /api/admin/classes/[id]`
- `POST`, `PATCH /api/admin/classes/[id]/assignments` (student assignment, removal, and transfer)

## Enforced Business Rules (`src/lib/db/repositories/classes.repository.ts`)
- Class groups require an active program, valid academic level, valid period, active teacher authorized to teach that program (`TEACHER_PROGRAM_MISMATCH`), and a curriculum matching the program and level (`CURRICULUM_MISMATCH`).
- Student assignments run inside a **Firestore transaction** verifying active student account, active/approved enrollment matching program/level/period, available capacity (`CLASS_CAPACITY_EXCEEDED`), and no duplicate active assignment (`DUPLICATE_CLASS_ASSIGNMENT`).
- Removals and transfers record a reason and preserve historical `classAssignments` documents without deleting them.
