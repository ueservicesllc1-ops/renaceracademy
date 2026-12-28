# Student Academic Progress

## Computation Engine
Implemented in `src/lib/assessments/progress-engine.ts` (`computeStudentProgressSummary`).

Progress is computed strictly from real Firestore records:
- **Subjects**: classified as `not_started`, `in_progress`, `completed` (all assessments evaluated with average ≥ passing threshold), or `not_achieved`.
- **Assessments**: counts evaluated vs pending active assessments and calculates average strictly across published results (`null` when none exist).
- **Competencies**: reduces append-only `studentCompetencyProgress` history to the latest state per competency while retaining full evaluation counts.
- **Attendance**: never treated as proof of academic mastery.

## Portal Views & APIs
- Admin: `/admin/student-progress`, `/admin/students/[id]/progress`
- Student: `/student/grades`, `/student/progress` (`/api/student/progress`)
- Parent (read-only, linked children only): `/parent/children/[studentId]/grades`, `/parent/children/[studentId]/progress` (`/api/parent/children/[studentId]/academics`)
