# Curriculum Management & Versioning — RENACER MUSIC ACADEMY

## Routes & Endpoints
- `/admin/curriculum`, `/admin/curriculum/new`, `/admin/curriculum/[id]`
- `/admin/units-topics` (unit and topic hierarchy + atomic reordering)
- `/admin/academic-periods` (term date validation & single active period guard)
- APIs: `/api/admin/curriculum`, `/api/admin/curriculum/[id]`, `/api/admin/units-topics`, `/api/admin/academic-periods`

## Versioning Architecture
- Working curricula live in `curriculum/{curriculumId}` (`draft`, `published`, `archived`).
- Publishing via `POST /api/admin/curriculum/[id]` (`curriculum:publish` required) increments `currentVersionNumber` and writes an **immutable** snapshot to `curriculumVersions/{curriculumId}_v{N}` in a single Firestore batch.
- `firestore.rules` explicitly enforces `allow update, delete: if false;` on `curriculumVersions/{docId}`, ensuring student historical records referencing published versions are never silently overwritten.
- Archived curricula become read-only while preserving all prior published versions.
