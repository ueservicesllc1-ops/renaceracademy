# Student Learning Progress Tracking

## Idempotent Persistence
- `studentLessonProgress/{courseId}_{lessonId}_{studentId}`
- `studentCourseProgress/{courseId}_{studentId}`
- `courseActivityEvents` (append-only activity log)

## Core Business Rules
1. Opening a lesson (`action: "open"`) or saving playback position (`action: "save_playback"`) **never** marks a lesson as completed.
2. Completion requires explicit confirmation (`student_confirm`, `activity_completed`, or `teacher_confirmed`).
3. Revisiting a lesson updates `lastActivityAt` / `playbackPositionSeconds` without duplicating completion records.
4. `calculateCourseCompletion` counts strictly **published required lessons** (`requiredForCompletion === true`); optional enrichment lessons do not block or inflate completion percentage.
5. Completing all required lessons triggers an in-app `course.completed` notification and preserves `courseVersionAtStart`.
