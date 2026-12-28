# Grading System & Institutional Policy

## Configurable Institutional Grading Scale
The academy's grading scale is stored in `institutionConfig/grading_policy` (manageable via `/api/admin/grading-policy` with `settings:write` permission) and audited under `grading_policy.updated`.

### Proposed Initial Defaults
- **90–100**: Excellent
- **80–89**: Very Good
- **70–79**: Good
- **60–69**: Developing
- **Below 60**: Needs Improvement
- Passing threshold: `70%`
- Decimal precision: `1`
- Incomplete weighted grade policy: `allowIncompleteWeightedGrade: false`

## Score Normalization & Weighted Final Grades
Implemented in `src/lib/assessments/grading-engine.ts`:
- `calculateRubricScore`: validates each criterion score is within `[0, criterion.maxPoints]`, multiplies by criterion weight, and normalizes to both `percentageScore` (0–100) and `rawScore` relative to `assessment.maxScore`.
- `calculateWeightedFinalGrade`: computes weighted averages across class assessments. When `allowIncompleteWeightedGrade` is `false` and any weighted assessment is unpublished or missing, returns `weightedPercentage: null` and `isComplete: false` to prevent misleading partial averages.

## Privacy & Publication Boundary
- `AssessmentResultDocument` separates `publicFeedback` from `privateTeacherNotes` and tracks `status: "draft" | "published"`.
- `sanitizeResultForStudentOrParent` returns `null` for `draft` results and strips `privateTeacherNotes` before returning data to Student or Parent portals.
- Firestore rules in `firestore.rules` enforce `resource.data.status == 'published'` for both students and linked parents.
