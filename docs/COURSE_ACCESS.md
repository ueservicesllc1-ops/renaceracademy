# Course Access Control & Discovery

## Authoritative Access Policy Engine
Implemented in `src/lib/lms/lms-engine.ts` (`canUserAccessCourse`).

### Supported Policies
- `program_enrolled`: active student enrollment in `course.programId`.
- `class_assigned`: active class assignment in `course.allowedClassGroupIds`.
- `assigned_students` / `explicitly_authorized`: active record in `courseAccessAssignments/{courseId}_{studentId}`.

### Role Boundaries
- **Students**: published courses only, active account required, policy match required.
- **Teachers**: courses they instruct or programs they are assigned to teach.
- **Parents**: no default access to private LMS course materials.
- **Administrators**: full preview and management access.

## Course Catalog & Access Requests
- Route: `/student/course-catalog`
- Students may submit access requests (`POST /api/student/course-catalog/request`), stored in `courseAccessRequests`.
- Administrators with `course_access:manage` approve or reject requests (`PATCH /api/admin/courses/[id]/access`), atomically granting `courseAccessAssignments` via Firestore transaction on approval.
