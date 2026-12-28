# Unified Student Lifecycle

## Supported Lifecycle Statuses
`applicant`, `admitted`, `enrolled`, `active`, `inactive`, `suspended`, `withdrawn`, `graduated`, `alumni`.

## Safeguards
- Enforced server-side via `isValidStudentLifecycleTransition` and `POST /api/admin/students/[id]/lifecycle` (`students:lifecycle:manage`).
- Every transition preserves prior status, effective date, reason, and responsible administrator in `studentLifecycleEvents` + `auditLogs`.
- Historical academic, attendance, financial, and communication records are never deleted upon withdrawal or graduation.
