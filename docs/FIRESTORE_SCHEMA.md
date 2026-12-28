# Firestore Database Schema — RENACER MUSIC ACADEMY

All collection names are centralized in `src/lib/firebase/collections.ts` and typed in `src/lib/db/models.ts`.

## 1. Phase 03 Foundational Collections

### `users/{uid}` (Document ID = Firebase Auth UID)
`uid`, `fullName`, `email`, `phone`, `photoURL`, `role`, `accountStatus` (`pending | active | suspended | disabled`), `preferredLanguage` (`es | en`), `emailVerified`, `createdAt`, `updatedAt`, `lastLoginAt`.

### `students/{studentId}`
`userId`, `studentCode`, `dateOfBirth`, `enrollmentStatus`, `academicProgramIds[]`, `currentAcademicLevel`, `modality`, `parentIds[]`, `assignedTeacherIds[]`, `enrollmentDate`, `createdAt`, `updatedAt`. (No authentication credentials duplicated.)

### `teachers/{teacherId}`
`userId`, `teacherCode`, `specialties[]`, `biography`, `qualifications`, `employmentStatus`, `assignedProgramIds[]`, `assignedStudentIds[]`, `createdAt`, `updatedAt`.

### `parents/{parentId}`
`userId`, `parentCode`, `linkedStudentIds[]`, `relationshipInformation`, `createdAt`, `updatedAt`.

### `departments/{departmentId}`
Official six initial IDs only: `piano`, `guitar`, `bass`, `drums`, `singing`, `music_production`. (Music Theory is integrated into programs; Music Direction and Worship Leadership are excluded in the initial phase.)

### `academicLevels/{levelId}`
Official five progression levels: `initiation` (1), `beginner` (2), `intermediate` (3), `advanced` (4), `specialization` (5).

### `programs/{programId}`
`name`, `slug`, `departmentId`, `description`, `modalityOptions[]`, `ageGroups[]`, `academicLevelIds[]`, `curriculumId`, `status`, `createdAt`, `updatedAt`.

### `enrollments/{enrollmentId}`
`studentId`, `programId`, `academicLevelId`, `modality`, `enrollmentDate`, `academicPeriodId`, `enrollmentStatus`, `paymentStatus`, `createdAt`, `updatedAt`. Initialized as `pending` / `unpaid`; activation and payment confirmation require authorized backend workflows.

### `auditLogs/{logId}`
`action`, `actorUid`, `actorRole`, `targetCollection`, `targetId`, `summary`, `metadata`, `createdAt`. Server-only append-only log.

## 2. Planned Future Module Collections (Conventions & Relationships)
Every future collection follows standard `createdAt`, `updatedAt`, `status`, and foreign-key ID references (`studentId`, `teacherId`, `programId`, `academicPeriodId`):

- **Academic Structure**: `academicPeriods`, `subjects`, `curriculum`, `curriculumVersions`, `lessons`
- **Scheduling & Delivery**: `classGroups`, `schedules`, `classSessions`, `attendance`
- **Evaluation**: `assignments`, `submissions`, `assessments`, `grades`, `certificates`
- **RENACER MUSIC CAMPUS**: `courses`, `courseModules`, `courseLessons`, `mediaAssets`
- **Finance**: `payments`, `invoices`, `subscriptions`
- **Communications**: `notifications`, `announcements`
