# Virtual Learning Platform (LMS) Architecture

## Overview
Phase 08 establishes the Renacer Music Campus Virtual Learning Platform on top of the existing academic hierarchy (programs, academic levels, curriculum versions, subjects, lessons, resources, assessments, and notifications).

## Separation of Concerns
The platform intentionally distinguishes three independent measures:
1. **Course Content Completion** (`studentCourseProgress`, `studentLessonProgress`): confirmed completion of published required digital lessons.
2. **Academic Assessment Performance** (`assessmentResults`, `gradebookRecords`): faculty-evaluated grades and rubric scores.
3. **Competency Achievement** (`studentCompetencyProgress`): evidence-backed faculty evaluations.

## Reuse Without Duplication
- `courseLessons.academicLessonId` references existing Phase 05 `lessons` documents.
- `courseLessons.linkedAssessmentId` references existing Phase 07 `assessments` documents (reusing submissions and grading repositories).
- Private media delivery reuses `createSignedB2DownloadUrl` from `src/lib/storage/b2-storage.ts`.
