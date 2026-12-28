# Navigation Structure — RENACER MUSIC ACADEMY

All navigation structures are centrally defined in `src/config/navigation.ts` and `src/config/programs.ts`.

## 1. Public Institutional Website (`src/app/(public)/`)

### Public Header
- **Left**: `BrandLogo` (`primary` variant, links to `/`)
- **Center Navigation**:
  - **Programs** (interactive dropdown menu listing `/programs` and all 6 official tracks)
  - **About** (`/about`)
  - **Online Learning** (`/online-learning`)
  - **Tuition** (`/tuition`)
  - **Faculty** (`/faculty`)
  - **Contact** (`/contact`)
- **Right Actions**:
  - **Login** (`/login`)
  - **Apply Now** (`/admissions`)
- **Mobile (`< lg`)**: Collapsible drawer with expandable Programs accordion and full-width Login / Apply Now actions.

### Complete Public Route Map (16 Routes)

| Route | Purpose |
| --- | --- |
| `/` | Institutional homepage (Sections A–I) |
| `/about` | Academy mission, values, and institutional placeholder profile |
| `/programs` | Overview catalog of all six official academic programs |
| `/programs/piano` | Piano program detail |
| `/programs/guitar` | Guitar program detail |
| `/programs/bass` | Bass program detail |
| `/programs/drums` | Drums program detail |
| `/programs/singing` | Singing program detail |
| `/programs/music-production` | Music Production program detail |
| `/faculty` | Reusable faculty directory (placeholder profiles) |
| `/online-learning` | Virtual Campus and hybrid modality overview |
| `/tuition` | Tuition structure (placeholder rates) |
| `/admissions` | Admissions process and validated inquiry form preview |
| `/contact` | Institutional contact placeholders and validated form preview |
| `/login` | Platform sign-in preview with direct links to dashboard shells |
| `/register` | Account registration preview |

## 2. Private Platform Portals (`src/app/(platform)/`)

All four portals share the reusable `DashboardShell` (`src/components/dashboard/DashboardShell.tsx`), providing:
- Persistent collapsible desktop sidebar (`#101010` Deep Black with Champagne Gold active accent)
- Responsive mobile/tablet slide-over drawer
- Sticky top bar with auto-generated breadcrumbs, portal switcher preview, interactive notifications dropdown, and user profile menu
- Standardized main content container

> **Note**: Role-based authentication and route protection will be enforced during the Firebase security phase.

### Admin Portal (`/admin`) — 12 Sections
1. Overview (`/admin`)
2. Students (`/admin/students`)
3. Teachers (`/admin/teachers`)
4. Academic Programs (`/admin/academic-programs`)
5. Curriculum (`/admin/curriculum`)
6. Enrollments (`/admin/enrollments`)
7. Class Scheduling (`/admin/class-scheduling`)
8. Finance (`/admin/finance`)
9. Virtual Campus (`/admin/virtual-campus`)
10. Certificates (`/admin/certificates`)
11. Reports (`/admin/reports`)
12. Settings (`/admin/settings`)

### Teacher Portal (`/teacher`) — 10 Sections
1. Overview (`/teacher`)
2. My Students (`/teacher/my-students`)
3. My Classes (`/teacher/my-classes`)
4. My Schedule (`/teacher/my-schedule`)
5. Curriculum (`/teacher/curriculum`)
6. Attendance (`/teacher/attendance`)
7. Assignments (`/teacher/assignments`)
8. Assessments (`/teacher/assessments`)
9. Grades (`/teacher/grades`)
10. Resources (`/teacher/resources`)

### Student Portal (`/student`) — 11 Sections
1. Overview (`/student`)
2. My Academic Program (`/student/my-academic-program`)
3. My Classes (`/student/my-classes`)
4. My Schedule (`/student/my-schedule`)
5. Virtual Courses (`/student/virtual-courses`)
6. My Assignments (`/student/my-assignments`)
7. My Grades (`/student/my-grades`)
8. My Progress (`/student/my-progress`)
9. Payments (`/student/payments`)
10. Certificates (`/student/certificates`)
11. Profile (`/student/profile`)

### Parent Portal (`/parent`) — 8 Sections
1. Overview (`/parent`)
2. My Children (`/parent/my-children`)
3. Academic Progress (`/parent/academic-progress`)
4. Attendance (`/parent/attendance`)
5. Schedules (`/parent/schedules`)
6. Payments (`/parent/payments`)
7. Documents (`/parent/documents`)
8. Notifications (`/parent/notifications`)
