import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  createAssessmentSchema,
  createProgressionRequestSchema,
  createSubmissionSchema,
  recordCompetencyEvaluationSchema,
  saveRubricSchema,
  type AssessmentDocument,
  type AssessmentResultDocument,
  type RubricCriterion,
  type StudentCompetencyProgressDocument,
} from "../src/lib/db/assessment-models";
import {
  DEFAULT_GRADING_POLICY,
  calculateRubricScore,
  calculateWeightedFinalGrade,
  resolvePerformanceBand,
  sanitizeResultForStudentOrParent,
  validateRubricConsistency,
} from "../src/lib/assessments/grading-engine";
import { computeStudentProgressSummary } from "../src/lib/assessments/progress-engine";
import { hasPermission } from "../src/lib/auth/permissions";
import { AUDIT_ACTIONS } from "../src/lib/db/models";
import type { CompetencyDocument, SubjectDocument } from "../src/lib/db/academic-models";

test("Assessment and submission schemas validate score bounds and HTTPS URLs", () => {
  const valid = createAssessmentSchema.safeParse({
    title: "Piano Technique Midterm",
    assessmentType: "practical_instrument",
    programId: "piano",
    academicLevelId: "beginner",
    subjectId: "subj-1",
    maxScore: 100,
    passingScore: 70,
    weight: 40,
    assessmentDate: "2026-05-15",
    status: "published",
  });
  assert.equal(valid.success, true);

  const invalidPass = createAssessmentSchema.safeParse({
    title: "Invalid Pass Score",
    assessmentType: "written_exam",
    programId: "piano",
    academicLevelId: "beginner",
    subjectId: "subj-1",
    maxScore: 50,
    passingScore: 70,
    weight: 20,
    assessmentDate: "2026-05-15",
  });
  assert.equal(invalidPass.success, false);

  const badUrl = createSubmissionSchema.safeParse({
    submissionType: "external_url",
    externalUrl: "http://insecure.example/video.mp4",
  });
  assert.equal(badUrl.success, false);

  const goodUrl = createSubmissionSchema.safeParse({
    submissionType: "external_url",
    externalUrl: "https://storage.example/recital.mp4",
  });
  assert.equal(goodUrl.success, true);
});

test("Rubric consistency and criterion weight score calculation enforce exact bounds", () => {
  const criteria: RubricCriterion[] = [
    {
      id: "tech",
      name: "Technical Execution",
      description: "Finger control and posture",
      maxPoints: 20,
      weight: 60,
      performanceLevels: {
        beginning: "Needs work",
        developing: "Developing",
        competent: "Competent",
        proficient: "Proficient",
        excellent: "Excellent",
      },
      evaluationGuidance: "",
    },
    {
      id: "rhythm",
      name: "Rhythm Accuracy",
      description: "Steady tempo",
      maxPoints: 10,
      weight: 40,
      performanceLevels: {
        beginning: "Needs work",
        developing: "Developing",
        competent: "Competent",
        proficient: "Proficient",
        excellent: "Excellent",
      },
      evaluationGuidance: "",
    },
  ];

  assert.equal(saveRubricSchema.safeParse({ criteria }).success, true);
  assert.equal(validateRubricConsistency(criteria, 100).valid, true);

  const badWeight = validateRubricConsistency([{ ...criteria[0], weight: 50 }], 100);
  assert.equal(badWeight.valid, false);

  // 18/20 * 60% = 54%, 8/10 * 40% = 32% => total 86%
  const score = calculateRubricScore(
    criteria,
    [
      { criterionId: "tech", pointsAwarded: 18, performanceLevel: "proficient", comment: "" },
      { criterionId: "rhythm", pointsAwarded: 8, performanceLevel: "proficient", comment: "" },
    ],
    100,
    1
  );
  assert.equal(score.percentageScore, 86);
  assert.equal(score.rawScore, 86);

  // Exceeding criterion maxPoints throws
  assert.throws(() =>
    calculateRubricScore(
      criteria,
      [
        { criterionId: "tech", pointsAwarded: 25, performanceLevel: "excellent", comment: "" },
        { criterionId: "rhythm", pointsAwarded: 8, performanceLevel: "proficient", comment: "" },
      ],
      100
    )
  );
});

test("Weighted final grade refuses incomplete calculation by default and respects policy", () => {
  const incomplete = calculateWeightedFinalGrade(
    [
      { assessmentId: "a1", weight: 40, maxScore: 100, rawScore: 90, status: "published" },
      { assessmentId: "a2", weight: 60, maxScore: 100, rawScore: null, status: "missing" },
    ],
    DEFAULT_GRADING_POLICY
  );
  assert.equal(incomplete.isComplete, false);
  assert.equal(incomplete.weightedPercentage, null);

  const complete = calculateWeightedFinalGrade(
    [
      { assessmentId: "a1", weight: 40, maxScore: 100, rawScore: 90, status: "published" },
      { assessmentId: "a2", weight: 60, maxScore: 100, rawScore: 80, status: "published" },
    ],
    DEFAULT_GRADING_POLICY
  );
  assert.equal(complete.isComplete, true);
  assert.equal(complete.weightedPercentage, 84);
  assert.equal(complete.performanceLabel, "Very Good");
  assert.equal(complete.passed, true);

  assert.equal(resolvePerformanceBand(95).label, "Excellent");
  assert.equal(resolvePerformanceBand(55).passed, false);
});

test("Grade publication privacy strips private teacher notes and hides draft results", () => {
  const draftResult: AssessmentResultDocument = {
    id: "a1_s1",
    assessmentId: "a1",
    studentId: "s1",
    programId: "piano",
    academicLevelId: "beginner",
    curriculumVersionId: "cv1",
    subjectId: "subj1",
    classGroupId: "cls1",
    teacherId: "t1",
    rawScore: 88,
    maxScore: 100,
    percentageScore: 88,
    performanceLabel: "Very Good",
    passed: true,
    rubricScores: [],
    publicFeedback: "Strong phrasing.",
    privateTeacherNotes: "INTERNAL ONLY: Needs extra sight-reading drill.",
    status: "draft",
    evaluatedAt: "2026-05-15T12:00:00Z",
    publishedAt: null,
    publishedByUid: null,
    updatedAt: "2026-05-15T12:00:00Z",
  };

  assert.equal(sanitizeResultForStudentOrParent(draftResult), null);

  const published = sanitizeResultForStudentOrParent({
    ...draftResult,
    status: "published",
    publishedAt: "2026-05-16T12:00:00Z",
  });
  assert.ok(published);
  assert.equal("privateTeacherNotes" in published, false);
  assert.equal(published.publicFeedback, "Strong phrasing.");
});

test("Student progress preserves historical competency evaluations and never auto-promotes", () => {
  const subjects: SubjectDocument[] = [
    {
      id: "subj-1",
      code: "PIA-101",
      name: { es: "Técnica", en: "Technique" },
      description: "",
      programId: "piano",
      academicLevelId: "beginner",
      isTransversalTheory: false,
      required: true,
      estimatedDurationHours: 12,
      recommendedPrerequisites: [],
      learningObjectives: [],
      status: "active",
      createdAt: "",
      updatedAt: "",
    },
  ];
  const assessments: AssessmentDocument[] = [
    {
      id: "a1",
      title: "Final Piano Jury",
      description: "",
      assessmentType: "final_evaluation",
      programId: "piano",
      academicLevelId: "beginner",
      curriculumVersionId: "cv1",
      subjectId: "subj-1",
      unitId: null,
      topicId: null,
      classGroupId: "cls-1",
      teacherId: "t1",
      competencyIds: ["c1"],
      evaluationInstructions: "",
      maxScore: 100,
      passingScore: 70,
      weight: 100,
      assessmentDate: "2026-06-01",
      submissionDeadline: null,
      status: "completed",
      isInstitutionalTemplate: false,
      createdByUid: "t1",
      createdAt: "",
      updatedAt: "",
    },
  ];
  const publishedResults: AssessmentResultDocument[] = [
    {
      id: "a1_s1",
      assessmentId: "a1",
      studentId: "s1",
      programId: "piano",
      academicLevelId: "beginner",
      curriculumVersionId: "cv1",
      subjectId: "subj-1",
      classGroupId: "cls-1",
      teacherId: "t1",
      rawScore: 92,
      maxScore: 100,
      percentageScore: 92,
      performanceLabel: "Excellent",
      passed: true,
      rubricScores: [],
      publicFeedback: "Excellent control",
      privateTeacherNotes: "",
      status: "published",
      evaluatedAt: "2026-06-02T10:00:00Z",
      publishedAt: "2026-06-02T10:00:00Z",
      publishedByUid: "t1",
      updatedAt: "2026-06-02T10:00:00Z",
    },
  ];
  const competencies: CompetencyDocument[] = [
    {
      id: "c1",
      programId: "piano",
      academicLevelId: "beginner",
      category: "technical",
      title: "Major Scales",
      description: "",
      measurableCriteria: "Play C, G, D major scales cleanly",
      status: "active",
      createdAt: "",
      updatedAt: "",
    },
  ];
  // Two historical records for same competency: earlier "developing", later "proficient"
  const competencyHistory: StudentCompetencyProgressDocument[] = [
    {
      id: "h1",
      studentId: "s1",
      programId: "piano",
      academicLevelId: "beginner",
      curriculumVersionId: "cv1",
      subjectId: "subj-1",
      competencyId: "c1",
      teacherId: "t1",
      assessmentId: null,
      state: "developing",
      evidence: "Midterm check",
      feedback: "Keep practicing",
      evaluatedAt: "2026-04-01T10:00:00Z",
      createdAt: "2026-04-01T10:00:00Z",
    },
    {
      id: "h2",
      studentId: "s1",
      programId: "piano",
      academicLevelId: "beginner",
      curriculumVersionId: "cv1",
      subjectId: "subj-1",
      competencyId: "c1",
      teacherId: "t1",
      assessmentId: "a1",
      state: "proficient",
      evidence: "Final Piano Jury",
      feedback: "Achieved",
      evaluatedAt: "2026-06-02T10:00:00Z",
      createdAt: "2026-06-02T10:00:00Z",
    },
  ];

  const summary = computeStudentProgressSummary({
    subjects,
    assessments,
    publishedResults,
    competencies,
    competencyHistory,
  });

  assert.equal(summary.completedSubjectsCount, 1);
  assert.equal(summary.averagePercentage, 92);
  assert.equal(summary.latestCompetencies[0].latestState, "proficient");
  assert.equal(summary.latestCompetencies[0].evaluationCount, 2);
  // Eligible for review ONLY — never automatically promoted
  assert.equal(summary.eligibility.status, "eligible_for_review");

  assert.equal(
    recordCompetencyEvaluationSchema.safeParse({
      studentId: "s1",
      programId: "piano",
      academicLevelId: "beginner",
      competencyId: "c1",
      state: "competent",
      evidence: "Verified during jury",
    }).success,
    true
  );

  assert.equal(
    createProgressionRequestSchema.safeParse({
      studentId: "s1",
      programId: "piano",
      fromAcademicLevelId: "beginner",
      toAcademicLevelId: "beginner",
      recommendationNotes: "Invalid same level",
    }).success,
    false
  );
});

test("Phase 07 RBAC permissions, audit actions, and Firestore security rules enforce strict boundaries", () => {
  // Only super_admin, general_director, and academic_director may approve progression
  assert.equal(hasPermission("academic_director", "progression:approve"), true);
  assert.equal(hasPermission("academic_coordinator", "progression:approve"), false);
  assert.equal(hasPermission("teacher", "progression:approve"), false);
  assert.equal(hasPermission("teacher", "progression:review"), true);
  assert.equal(hasPermission("student", "grades:write"), false);
  assert.equal(hasPermission("parent", "grades:write"), false);
  assert.equal(hasPermission("parent", "grades:read"), true);

  assert.ok(AUDIT_ACTIONS.includes("assessment.created"));
  assert.ok(AUDIT_ACTIONS.includes("grade.published"));
  assert.ok(AUDIT_ACTIONS.includes("competency.evaluated"));
  assert.ok(AUDIT_ACTIONS.includes("progression.decided"));

  const rules = fs.readFileSync(path.join(process.cwd(), "firestore.rules"), "utf-8");
  assert.ok(rules.includes("match /assessmentResults/{resultId}"));
  assert.ok(rules.includes("resource.data.status == 'published'"));
  assert.ok(rules.includes("match /studentCompetencyProgress/{entryId}"));
  assert.ok(rules.includes("match /academicProgressionRequests/{requestId}"));
});
