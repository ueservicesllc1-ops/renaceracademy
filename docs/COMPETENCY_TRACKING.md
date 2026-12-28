# Competency Tracking System

## Design Principles
1. Reuses the Phase 05 `competencies` catalog (`programId`, `academicLevelId`, `category`, `measurableCriteria`).
2. Attendance never marks a competency achieved; every evaluation requires explicit faculty evidence (`evidence` field required).
3. Historical preservation: evaluations are stored as append-only documents in `studentCompetencyProgress` (`update, delete: if false` in Firestore rules). Reassessing a student adds a new timestamped record rather than overwriting history.

## Achievement States
`not_assessed`, `beginning`, `developing`, `competent`, `proficient`, `mastered`.
States `competent`, `proficient`, and `mastered` count toward achieved competency milestones.

## Permissions & Routes
- Permissions: `competencies:read`, `competencies:evaluate`.
- Teachers may only record competency evaluations for students assigned to them (`assertTeacherStudentAccess`).
- Admin UI: `/admin/competencies`
- API: `/api/admin/competencies` (`GET`, `POST`)
- Audit action: `competency.evaluated`
- In-app notification: `competency.achieved` stored in Firestore `notifications`.
