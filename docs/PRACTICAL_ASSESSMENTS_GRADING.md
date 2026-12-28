# Practical Music Assignments, Review & Grading Workflow (Phase 13.1)

## Collections Reused (Zero Duplication)
- `assessments` (Phase 07)
- `assessmentRubrics` (Phase 07)
- `assessmentSubmissions` (Phase 07 — extended with optional `mediaAssetId`, `uploadVerified`)
- `assessmentResults` (Phase 07 — extended with append-only `gradingHistory`)
- `mediaAssets` (Phase 13 — verified private Backblaze B2 objects)

## 1. Student Practical Submission Flow
1. On `/student/assessments/[id]`, `StudentAssessmentSubmitClient` embeds `CampusMediaUploadWidget` (`scope="assignment_submission"`, `visibility="assigned_teachers"`).
2. The file uploads directly to private Backblaze B2 via 300s presigned `PUT` and is verified server-side via B2 `HEAD` (`POST /api/campus/media/complete`).
3. Submitting `POST /api/student/assessments/[id]/submit` verifies server-side that `mediaAssetId` exists, belongs to `user.uid`, has `scope === "assignment_submission"`, and `uploadStatus === "uploaded"`.
4. Every resubmission increments `revisionCount` and appends a `SubmissionRevisionEntry` (including `mediaAssetId` and `fileName`) to `history` — never overwriting previous submissions.
5. Submitting practical work sets status to `submitted` or `late` and **never** automatically grants a passing grade.

## 2. Teacher Review & Grading Flow
1. On `/teacher/assessments/[id]`, `TeacherEvaluationWorkspaceClient` loads authorized submissions via `GET /api/admin/assessments/[id]` (which blocks students/parents, validates teacher ownership or assigned class, and strips raw B2 `storageKey`).
2. Clicking **Play / Open Submission** requests a temporary 300s signed URL from `GET /api/campus/media/signed-url?mediaAssetId=...`.
   - For `assignment_submission` assets, `getSignedCampusMediaUrl` strictly permits ONLY the uploading student, authorized admins, or assigned program teachers (other students and unrelated parents receive HTTP `403`).
   - Audio/video submissions open inline in `MusicCampusPlayer` (with 0.5x–2.0x pitch-preserved playback and A–B loop review); PDF/sheet music opens in a new tab.
3. Teachers grade via `POST /api/teacher/assessments/[id]/evaluate` (`save_draft`, `publish`, or `return_for_revision`) using rubric criteria or numeric score + `publicFeedback` + `privateTeacherNotes`.
4. Every evaluation appends an immutable `GradingHistoryEntry` to `assessmentResults.gradingHistory`, preserving full grading and feedback history.
5. Students and authorized linked parents view only `published` results sanitized by `sanitizeResultForStudentOrParent` (stripping `privateTeacherNotes`).
