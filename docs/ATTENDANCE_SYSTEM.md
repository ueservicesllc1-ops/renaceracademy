# Attendance System — RENACER MUSIC ACADEMY

## Routes & Endpoints
- `/admin/attendance`, `/teacher/attendance`, `/student/attendance`
- `GET`, `POST /api/admin/attendance` (`attendance:read`, `attendance:write`)
- `GET /api/student/operations` (student personal attendance & summary)
- `GET /api/parent/children/[studentId]/attendance` (verifies `assertParentChildAccess`)

## Privacy, Integrity & Calculation (`src/lib/operations/attendance-calc.ts`)
- Attendance uses deterministic IDs (`${sessionId}_${studentId}`) and rejects students not actively assigned to the session's `classGroupId` (`STUDENT_NOT_IN_CLASS`).
- Teachers can only record attendance for their own assigned sessions (`TEACHER_SESSION_FORBIDDEN`).
- Initial recording logs `attendance.recorded`; edits/corrections log `attendance.corrected` in `auditLogs`.
- `calculateAttendanceSummary` excludes `cancelled` and `rescheduled` sessions so they never count as absences.
