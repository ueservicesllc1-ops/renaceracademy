# Digital Courses, Modules & Lessons

## Data Hierarchy
`courses` → `courseModules` (ordered) → `courseLessons` (ordered, required or optional).

## Lifecycle & Versioning
- Courses begin in `draft` status and are hidden from students.
- Publishing requires `courses:publish` (`super_admin`, `general_director`, `academic_director`), increments `publishedVersionNumber`, records `publishedAt`, and preserves `curriculumVersionId`.
- Archiving transitions status to `archived` without deleting historical progress.

## Admin Routes & APIs
- Routes: `/admin/courses`, `/admin/courses/new`, `/admin/courses/[id]`, `/admin/courses/[id]/modules`
- APIs: `/api/admin/courses`, `/api/admin/courses/[id]`, `/api/admin/courses/[id]/modules`
