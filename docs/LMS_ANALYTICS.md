# LMS Analytics

## Overview
Implemented in `src/lib/db/repositories/lms-analytics.repository.ts`, `/api/admin/learning-analytics`, and `/admin/learning-analytics`.

## Verified Metrics
- Published vs draft courses
- Active course enrollments (deduplicated union of active learners with progress or explicit assignments)
- Average completion rate (based strictly on confirmed required lesson completions, never passive video views)
- Completed courses count
- Total confirmed lesson completions
- Per-course breakdown

## Filters
Supports filtering by `programId`, `courseId`, `teacherId`, and `studentId`. Protected by `course_analytics:read`.
