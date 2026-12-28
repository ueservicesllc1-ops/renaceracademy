# Renacer Music Academy — Academic Quality Assurance & Student Learning Excellence (Phase 16)

> **Institutional Credential Notice:** All certificates and diplomas issued by Renacer Music Academy are **institutional credentials of Renacer Music Academy**. They are **not** university degrees or externally accredited higher-education qualifications.

---

## 1. Academic Quality System Architecture

Phase 16 layers deterministic, evidence-based academic quality assurance on top of Phases 05–15 without duplicating existing academic, assessment, attendance, LMS, or certificate infrastructure:

```
Portals (ES/EN) ──► Phase 16.2 Authorized APIs ──► academic-quality.repository.ts (Admin SDK)
                                                          │
                                       ┌──────────────────┼──────────────────┐
                                       ▼                  ▼                  ▼
                            learning-outcomes     student-risk-and-    academic-quality-
                                 engine             development          monitoring
                                                      engine               engine
                                       │                  │                  │
                                       └──────────────────┼──────────────────┘
                                                          ▼
                                     Existing Phase 05–15 Collections +
                                   studentLearningGoals + academicInterventions +
                                      institutionConfig/academicQualityPolicy
```

All academic indicators are computed strictly from stored Firestore records. Missing data is explicitly reported as `null` or `insufficient_data` — never fabricated or coerced to zero.

---

## 2. Three Pure Domain Engines (`src/lib/quality/`)

1. **`learning-outcomes-engine.ts`**: Evaluates required competencies by program, level, optional subject, and domain (`theoretical`, `practical`, `integrated`); separates `achieved`, `evaluated_below_target`, and `unevaluated`; preserves genuine `0%` grades vs. `null`; identifies cohort recurring difficulty hotspots while excluding unevaluated students from the denominator.
2. **`student-risk-and-development-engine.ts`**: Computes advisory multi-signal risk (`low | moderate | high | insufficient_data`) from published grades, grade trends, attendance rates, consecutive unexcused absences, overdue active assessments, and stalled competencies. Separates teacher-verified practical rubric dimensions from advisory-only `practiceLogs`.
3. **`academic-quality-monitoring-engine.ts`**: Computes equivalent-context teacher evaluation consistency (with sample-size suppression), curriculum coverage classifications, comparable-period retention, progression approvals, and institutional certificate counts (`status === "valid"`).

---

## 3. Academic Quality Data Models (`src/lib/db/academic-quality-models.ts`)

- **Backward-Compatible `CompetencyDocument` Extensions** (`src/lib/db/academic-models.ts`): optional `subjectId?: string | null`, `domainType?: "theoretical" | "practical" | "integrated"` (defaults to `"integrated"`), `targetAchievementState?: "beginning" | "developing" | "competent" | "proficient" | "mastered"` (defaults to `"competent"`).
- **`AcademicQualityPolicyDocument`**: Configurable thresholds with Zod validation (`attendanceHighRiskThresholdPct < attendanceWarningThresholdPct`, `minSampleSizeForConsistency >= 3`).
- **`StudentLearningGoalDocument`**: Separates `origin` (`student_personal`, `teacher_assigned`, `academic_leadership`), creator (`createdByUid`/`createdByRole`), and achievement verifier (`verifiedByUid`, `verifiedAt`, append-only `verificationHistory`).
- **`AcademicInterventionDocument`**: Records human-opened interventions with `riskLevelAtOpen`, real `triggerSignals`, `actionPlan`, `assignedToUid`, `followUpDate`, `status`, `outcomeSummary`, and confidential `internalNotes`.

---

## 4. Existing Collections Reused

`programs`, `academicLevels`, `academicPeriods`, `curriculum`, `subjects`, `units`, `competencies`, `classGroups`, `classAssignments`, `classSessions`, `attendance`, `practiceLogs`, `assessments`, `assessmentRubrics`, `assessmentSubmissions`, `assessmentResults`, `studentCompetencyProgress`, `academicProgressionRequests`, `enrollments`, `certificates`, `institutionConfig`, `auditLogs`.

---

## 5. Two New Collections

1. **`studentLearningGoals`** — Personalized student and teacher-assigned learning goals.
2. **`academicInterventions`** — Formal academic support & intervention records managed by academic leadership and assigned faculty.

---

## 6. Policy Configuration (`institutionConfig/academicQualityPolicy`)

- Read via `GET /api/admin/academic-quality/policy` (`quality:read_institutional`).
- If no document exists, returns `DEFAULT_ACADEMIC_QUALITY_POLICY` with `isDefault: true` **without silently persisting it**.
- Updated via `PATCH /api/admin/academic-quality/policy` (`quality:policy:manage`) inside a Firestore transaction preserving unspecified fields and validating all threshold invariants.

---

## 7. API Endpoints & Permissions

| Endpoint | Methods | Required Authorization |
|---|---|---|
| `/api/student/academic-development` | `GET` | `student` (self-only) |
| `/api/student/learning-goals` | `GET`, `POST`, `PATCH` | `student` (self-only personal goals) |
| `/api/teacher/academic-quality` | `GET` | `teacher` (actively assigned classes/students only) |
| `/api/teacher/learning-goals` | `POST`, `PATCH` | `teacher` (assigned students) or `quality:interventions:manage` |
| `/api/admin/academic-quality/overview` | `GET` | `quality:read_institutional` |
| `/api/admin/academic-quality/interventions` | `GET`, `POST`, `PATCH` | `quality:interventions:manage` (teachers: scoped `GET` & limited `PATCH` on assigned students) |
| `/api/admin/academic-quality/policy` | `GET`, `PATCH` | `GET`: `quality:read_institutional`; `PATCH`: `quality:policy:manage` |

---

## 8. DTO Privacy Boundaries (`src/lib/quality/dto-projections.ts`)

- Students and parents never receive raw Firestore documents, `privateTeacherNotes`, draft assessment results, `academicInterventions`, `internalNotes`, or `teacherConsistency` analytics.
- Assigned teachers receive `TeacherInterventionDTO` (which strips `internalNotes`) and never receive institutional teacher consistency comparisons.
- All request bodies use `.strict()` Zod schemas to prevent mass assignment.

---

## 9. Student Learning Goals Lifecycle

- **Personal (`student_personal`):** Created and updated (`active`, `in_progress`, `archived`) by the student. Students cannot self-verify achievement or modify teacher/leadership goals.
- **Assigned (`teacher_assigned` / `academic_leadership`):** Created with student-visible `publicGuidance` and formally verified (`status: "achieved"`) by assigned faculty or academic leadership, appending an immutable `GoalVerificationEntry` to `verificationHistory`.

---

## 10. Academic Intervention Lifecycle

- Opened exclusively by authorized academic leadership (`quality:interventions:manage`) based on real observed risk signals (`open` → `in_progress` → `monitoring` → `resolved` / `closed`).
- Assigned teachers may update progress (`in_progress` / `monitoring`, `followUpDate`, `outcomeSummary`) for their actively assigned students without accessing `internalNotes`.

---

## 11. Risk Indicator Interpretation

- Risk classifications (`low`, `moderate`, `high`, `insufficient_data`) are **strictly advisory and explanatory** (`advisoryOnly: true`, `automaticSanctionsAllowed: false`).
- Risk signals never automatically suspend students, block enrollment, alter grades, deny certificates, or trigger disciplinary actions.
- Optional `practiceLogs` are strictly informational and never penalize students.

---

## 12. Teacher Consistency Calculation Safeguards

- Teachers are compared **strictly within equivalent contexts** (`programId::academicLevelId::subjectId::assessmentType`).
- Unrelated instruments or assessment types are never compared.
- `sampleSize` is always exposed; `varianceAlert` is suppressed whenever `sampleSize < policy.minSampleSizeForConsistency` (default `5`).

---

## 13. Curriculum Coverage Classifications

- `insufficient_data`: No executed sessions or published assessments exist yet.
- `not_taught`: Operational activity exists, but no executed session covers the unit/competency.
- `taught_not_assessed`: Executed session evidence exists, but no published assessment covers it.
- `assessed_and_completed`: Both instructional delivery and published assessment evidence exist.

---

## 14. Dashboard Routes (Bilingual ES Default / EN)

- `/student/progress` — Student Academic Excellence Dashboard
- `/student/learning-goals` — Student Learning Goals Manager
- `/teacher/academic-quality` — Teacher Academic Quality Workspace
- `/admin/academic-quality` — Academic Director Quality Assurance Dashboard (5 tabs)

---

## 15. Audit Logging Events

Emitted via `writeAuditLog()` (never logging `internalNotes`):
- `learning_goal.created`
- `learning_goal.updated`
- `learning_goal.verified`
- `intervention.opened`
- `intervention.updated`
- `intervention.resolved`
- `academic_quality_policy.updated`

---

## 16. Firestore Security Rules & Composite Indexes

- **`firestore.rules` (Section `8e`):** Client writes denied (`allow write: if false;`) on both `studentLearningGoals` and `academicInterventions`; students and parents are strictly forbidden from reading `academicInterventions`.
- **`firestore.indexes.json` (3 Phase 16 indexes, 21 total):**
  - `studentLearningGoals`: `(studentId ASC, status ASC, createdAt DESC)`
  - `academicInterventions`: `(studentId ASC, status ASC, createdAt DESC)`
  - `academicInterventions`: `(status ASC, programId ASC, createdAt DESC)`

---

## 17. Testing Procedures

- `npm.cmd run test:quality` — Runs all Phase 16.1–16.4 unit, API/DTO, UI, and QA suites.
- `npm.cmd test` — Runs the complete platform regression suite (Phases 03–16.4 + Railway B2 Proxy).
- `npm.cmd run test:browser` — Runs real headless Chromium CDP tests (Google Chrome & Microsoft Edge).
- `npm.cmd run typecheck`, `npm.cmd run lint`, `npm.cmd run build` — Static type, lint, and production build checks.

---

## 18. Railway Deployment Requirements

- Deploy `firestore.rules` and `firestore.indexes.json` via `firebase deploy --only firestore:rules,firestore:indexes`.
- Configure server-only `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`, `NEXT_PUBLIC_SITE_URL`, and `B2_*` variables in Railway (see `docs/B2_PROXY_RAILWAY.md`).

---

## 19. Known Limitations & Operational Dependencies

- Institutional overview reads are bounded (`limit <= 300` per collection query). For very large multi-year academies (>300 records per filtered program/period), scheduled rollup snapshots or cursor pagination can be introduced in a future phase without altering API contracts.
- Firebase Emulator Suite and live Firestore E2E verification remain pending until `firebase-tools` + Java JDK (or staging Firebase Admin credentials) are available in the execution environment.
