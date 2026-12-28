# Student Onboarding — Renacer Music Academy

## Overview
Every accepted application converted into an enrollment initializes a `studentOnboarding` document tracking mandatory and optional institutional onboarding tasks.

## Portal Interfaces (Phase 11.1)
1. **Student Onboarding (`/student/onboarding` + `/api/student/onboarding`)**:
   - Strictly scoped to the authenticated student's own record.
   - Displays mandatory vs. optional tasks, progress bar, class assignment status, Virtual Campus (LMS) readiness, enrollment requirements, and student-safe financial status (never exposing third-party responsible payer details when `responsiblePayerUid !== studentUid`).
   - Supports student self-completion ONLY for `student_profile_completed` and `initial_orientation_completed` (with explicit policy acknowledgment checkbox).
   - Embeds `DocumentUploadWidget` for private B2 document uploads and replacements.
2. **Parent/Guardian Onboarding (`/parent/children/[studentId]/onboarding` + `/api/parent/children/[studentId]/onboarding`)**:
   - Requires `parent` role AND an administratively verified `guardianRelationships` record (`verificationStatus === "verified"`). Matching email addresses alone never grant access.
   - Displays child's progress, guardian-specific tasks, enrollment requirements, document review status, and private B2 upload for guardian authorization documents.
3. **Administrative Onboarding Management (`/admin/onboarding`, `/admin/onboarding/[studentId]` + `/api/admin/onboarding/*`)**:
   - Requires `onboarding:manage` permission.
   - Filterable directory by incomplete-only, academic program, and academic period.
   - Detail page allows reviewing/approving/rejecting uploaded documents, reopening tasks, and manually marking tasks complete ONLY with an explicit administrative reason (minimum 5 characters), logged with `actorUid` and `actorRole` in `auditLogs`.
