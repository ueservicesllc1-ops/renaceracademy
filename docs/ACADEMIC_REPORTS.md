# Administrative Academic Reports

## Overview
Implemented in `src/lib/db/repositories/academic-reports.repository.ts`, `/api/admin/reports/academic`, and `/admin/reports/academic`.

## Supported Filters
- `programId`
- `academicLevelId`
- `teacherId`
- `subjectId`
- `classGroupId`

## Real Metrics Computed
- Total & published assessments
- Assessment completion rate (evaluated published results / total submissions)
- Average performance percentage across published results
- Pending evaluations count
- Students needing additional support (published average below configured `passingThreshold`)
- Competency achievement state distribution
- Academic level progression review counts (`underReview`, `approved`, `rejected`)

## Small Sample Guard
Whenever fewer than 5 published assessment results match the active filter, `sampleSizeWarning: true` is returned and displayed prominently so administrators do not over-interpret small datasets.
