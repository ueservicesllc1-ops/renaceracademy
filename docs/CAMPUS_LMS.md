# Renacer Music Campus (LMS) — Architecture & Operations Guide (Phase 13)

## 1. Reuse & Non-Duplication
Phase 13 extends the existing Phase 05 (`academicResources`), Phase 07 (`assessments`, `assessmentSubmissions`, `assessmentResults`), Phase 08 (`courses`, `courseModules`, `courseLessons`, `studentCourseProgress`, `studentLessonProgress`), and Phase 11.1 (`b2-storage.ts`) architecture without creating duplicate collections or bypassing RBAC/financial workflows.

## 2. Specialized Music Player (`src/components/lms/MusicCampusPlayer.tsx`)
- **Audio & Video Playback**: Streams authorized temporary Backblaze B2 signed `GET` URLs (`GET /api/campus/media/signed-url`).
- **Playback Speed (0.5x – 2.0x) with Pitch Preservation**: Supports `0.5x`, `0.75x`, `1.0x`, `1.25x`, `1.5x`, `1.75x`, and `2.0x` with `preservesPitch = true` (including `webkitPreservesPitch` and `mozPreservesPitch`) enabled by default.
- **A–B Section Repeat**: Allows students to set custom `A` and `B` timestamps to loop difficult musical passages automatically.
- **Volume & Backing-Track Playback**: Independent main volume and optional synchronized backing-track audio toggle/volume.

## 3. Secure Backblaze B2 Media Pipeline (`mediaAssets`)
- `POST /api/campus/media/upload` validates caller authorization (students restricted strictly to `assignment_submission`; teachers restricted to assigned courses or `resource_library`), enforces MIME/extension consistency, path-traversal protection, and scope-aware size caps (15 MB PDFs/sheet music, 25 MB student audio/video submissions, 100 MB course media/backing tracks), and returns a 300s AWS SigV4 presigned `PUT` URL.
- `POST /api/campus/media/complete` executes a server-signed B2 `HEAD` check (`verifyB2ObjectExists`) before marking `uploadStatus: "uploaded"`.
- `GET /api/campus/media/signed-url` enforces `canUserAccessResource` + enrollment/assignment scope before issuing temporary 300s signed `GET` URLs. Raw B2 credentials and `storageKey` values are never exposed to the browser.

## 4. Progressive Learning, Quizzes & Practical Assessments
- **Course Structure**: `Course → Modules → Units (courseUnits) → Lessons (courseLessons)`.
- **Progressive Unlocking**: `evaluateProgressiveLessonAccess` enforces explicit `prerequisiteLessonIds` and sequential module/lesson unlocking (`unlockMode: "sequential"`), preventing unauthorized progress manipulation.
- **Quizzes & Examinations (`courseQuizzes`, `quizAttempts`)**: Supports `quiz`, `written_exam`, `ear_training`, and `music_reading` with `multiple_choice`, `true_false`, and `short_answer` questions. Answer keys are stripped server-side via `sanitizeQuizForStudent` before delivery; objective questions are auto-graded and open answers are queued for teacher grading.
- **Practical Music Submissions**: Extends Phase 07 `assessmentSubmissions` with `mediaAssetId` and `uploadVerified` while preserving full revision history and rubric grading.

## 5. Digital Music Resource Library & Student Dashboard
- **Student Dashboard (`/student/campus` & `/api/student/campus-dashboard`)**: Displays course progress bars, completed & pending lessons, upcoming assignments, published assessment results (never exposing `privateTeacherNotes`), and teacher feedback from assessments & practice logs.
- **Digital Music Library (`/student/library`, `/teacher/library` & `/api/campus/library`)**: Combines Phase 05 `academicResources` and verified `mediaAssets`, filtered strictly by role, enrollment, program, resource type, and search.
- **Teacher Content Management (`/teacher/courses/[id]/manage`)**: Assigned course instructors author draft units, quizzes, and upload private B2 course media/backing tracks without bypassing leadership publication controls.

## 6. Live Class Preparation (Extensible Blueprint)
`LiveSessionBlueprint` (`providerType: "none" | "external_url" | "future_webrtc" | "future_livekit"`, `scheduledStartUtc`, `durationMinutes`, `recordingMediaAssetId`) is defined on `CourseLessonDocument` and `campus-models.ts` to support future live virtual classrooms cleanly without introducing video conferencing dependencies in Phase 13.

## 7. Phase 13.1 Verification & Deep-Dive Docs
- **Music Player Pitch Preservation, Drift Sync & Browser Limitations**: see `docs/MUSIC_PLAYER_TECHNICAL.md`.
- **Practical Music Assignment B2 Review, Submission History & Grading History**: see `docs/PRACTICAL_ASSESSMENTS_GRADING.md`.

