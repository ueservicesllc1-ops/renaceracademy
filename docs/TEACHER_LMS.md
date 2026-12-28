# Teacher LMS Management

## Scope & Routes
- Routes: `/teacher/courses`, `/teacher/courses/[id]`
- API: `/api/teacher/courses`

## Capabilities & Restrictions
- Teachers can view only courses where they are assigned as instructor (`instructorId === user.uid`).
- Inspect module and lesson structures, preview lesson types, and review enrolled learner completion percentages and last activity dates.
- Teachers cannot modify institutional curricula or publish/archive courses (`courses:write` and `courses:publish` remain under academic administration control).
