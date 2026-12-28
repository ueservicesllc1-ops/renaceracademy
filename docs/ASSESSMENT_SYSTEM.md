# Assessment System Architecture

## Overview
Phase 07 implements the institutional assessment, rubric, and submission subsystem on top of Renacer Music Academy's existing program, academic level, curriculum version, subject, and class group models.

## Supported Assessment Types
`practical_instrument`, `written_exam`, `music_reading`, `rhythm_timing`, `ear_training`, `vocal_technique`, `performance`, `music_production_project`, `homework_assignment`, and `final_evaluation`.

## Lifecycle Statuses
`draft` → `published` → `open` → `closed` → `completed` → `archived`.

## Flexible Rubrics
- Stored in `assessmentRubrics/{assessmentId}`.
- Every program/assessment can define its own evaluation criteria, max points, percentage weights, performance level descriptors (`beginning`, `developing`, `competent`, `proficient`, `excellent`), and guidance.
- Server-side validation (`validateRubricConsistency`) enforces unique criterion IDs, positive max points, and criterion weights totaling 100%.

## Student Submissions & Resubmission History
- Stored in `assessmentSubmissions/{assessmentId}_{studentId}`.
- Supports `written_response`, `external_url` (HTTPS validated), `file_reference`, `audio_reference`, `video_reference`, and `in_class_practical`.
- Every submission appends an entry to `history[]` (`revisionNumber`, `submittedAt`, `statusAtSubmission`) so resubmissions never erase prior student work.
- Direct binary upload to Backblaze B2 remains pending storage pipeline activation; metadata and HTTPS link references are fully operational without exposing B2 credentials.

## Routes & API Endpoints
- Admin: `/admin/assessments`, `/admin/assessments/new`, `/admin/assessments/[id]`
- Teacher: `/teacher/assessments`, `/teacher/assessments/[id]`
- Student: `/student/assessments`, `/student/assessments/[id]`
- APIs: `/api/admin/assessments`, `/api/admin/assessments/[id]`, `/api/teacher/assessments/[id]/evaluate`, `/api/student/assessments`, `/api/student/assessments/[id]/submit`
