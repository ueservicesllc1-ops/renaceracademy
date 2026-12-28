# Controlled Academic Level Progression

## Core Institutional Rule
Students are **never** automatically promoted to the next academic level based solely on a numerical average or time elapsed.

## Eligibility & Review Workflow
1. `computeStudentProgressSummary` evaluates three objective criteria:
   - Required subjects completed
   - Required competencies evaluated and achieved (`competent`, `proficient`, or `mastered`)
   - Minimum published average threshold met
2. When met, eligibility is marked `eligible_for_review` (otherwise `not_eligible`).
3. Teachers or coordinators with `progression:review` submit a formal recommendation (`POST /api/admin/student-progress`), creating an `academicProgressionRequests` document in `under_review` state.
4. Only roles holding `progression:approve` (`super_admin`, `general_director`, `academic_director`) may approve or reject the request (`PATCH /api/admin/student-progress`).
5. On `approved`, a Firestore transaction updates `students/{studentId}.currentAcademicLevel` to `toAcademicLevelId` while preserving `fromAcademicLevelId`, `curriculumVersionId`, `eligibilitySummary`, and decision metadata in the immutable progression request record.
6. Every request and decision is recorded in `auditLogs` (`progression.requested`, `progression.decided`) and triggers an in-app `progression.decided` notification.
