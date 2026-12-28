# Lesson Planning & Teaching Content — RENACER MUSIC ACADEMY

## Routes & Endpoints
- `/admin/lessons`, `/admin/lessons/[id]`
- `GET`, `POST /api/admin/lessons` (`lessons:read`, `lessons:write`)
- `GET`, `PATCH /api/admin/lessons/[id]`
- Teacher Read-Only Delivery Preview: `/teacher/curriculum` via `GET /api/teacher/academic-content`

## Lesson Structure
Each lesson connects `programId`, `academicLevelId`, `curriculumId`, `subjectId`, `unitId`, and `topicId`, storing learning objectives, required previous knowledge, theoretical explanation, practical demonstration, exercises, required materials, suggested duration, evaluation method, homework assignment, linked `resourceIds`, and `status` (`draft | published | archived`).

## Scope Note
Class scheduling, teacher-to-class assignment, and attendance tracking are intentionally deferred to future phases.
