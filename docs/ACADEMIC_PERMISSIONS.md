# Academic Permissions — RENACER MUSIC ACADEMY

Defined in `src/lib/auth/permissions.ts` and enforced in every `/api/admin/*`, `/api/teacher/*`, and `/api/academic-resources/*` endpoint as well as `firestore.rules`.

| Role | Periods | Curriculum Write | Curriculum Publish/Archive | Subjects & Lessons Write | Resources Write | Teacher Read-Only |
| --- | --- | --- | --- | --- | --- | --- |
| `super_admin` | Read / Write | Yes | Yes | Yes | Yes | Yes |
| `general_director` | Read / Write | Yes | Yes | Yes | Yes | — |
| `academic_director` | Read / Write | Yes | Yes | Yes | Yes | — |
| `academic_coordinator` | Read | Yes | No | Yes | Yes | — |
| `admin_staff` | Read | No | No | No | No | — |
| `teacher` | — | No | No | No | No | Assigned programs (published only) |
| `student` | — | No | No | No | No | Published curricula & authorized resources |
| `parent` | — | No | No | No | No | No unrestricted academic access |
