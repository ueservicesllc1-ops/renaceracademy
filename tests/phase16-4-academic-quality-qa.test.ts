import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import type {
  AcademicPeriodDocument,
  CompetencyDocument,
} from "../src/lib/db/academic-models";
import type {
  AssessmentDocument,
  AssessmentResultDocument,
  StudentCompetencyProgressDocument,
} from "../src/lib/db/assessment-models";
import type { EnrollmentDocument } from "../src/lib/db/models";
import type { CertificateDocument } from "../src/lib/db/certificates-models";
import { evaluateStudentLearningOutcomes } from "../src/lib/quality/learning-outcomes-engine";
import { computeStudentRiskAndDevelopment } from "../src/lib/quality/student-risk-and-development-engine";
import {
  computeInstitutionalProgressionAndRetention,
  computeTeacherEvaluationConsistency,
} from "../src/lib/quality/academic-quality-monitoring-engine";

test("Phase 16.4 QA — Out-of-order competency history selects latest timestamp, and genuine 0% triggers risk while missing result stays insufficient_data", () => {
  const comp: CompetencyDocument = {
    id: "c-order",
    programId: "vocals",
    academicLevelId: "intermediate",
    domainType: "practical",
    targetAchievementState: "proficient",
    category: "technical",
    title: "Breath Support & Phrasing",
    description: "",
    measurableCriteria: "Sustain 8-bar phrase cleanly",
    status: "active",
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  };

  // Deliberately unsorted history: newer proficient entry appears BEFORE older beginning entry
  const unsortedHistory: StudentCompetencyProgressDocument[] = [
    {
      id: "h-new",
      studentId: "stu-v1",
      programId: "vocals",
      academicLevelId: "intermediate",
      curriculumVersionId: null,
      subjectId: null,
      competencyId: "c-order",
      teacherId: "tch-1",
      assessmentId: null,
      state: "proficient",
      evidence: "Recital jury",
      feedback: "Strong breath control",
      evaluatedAt: "2026-03-15T00:00:00.000Z",
      createdAt: "2026-03-15T00:00:00.000Z",
    },
    {
      id: "h-old",
      studentId: "stu-v1",
      programId: "vocals",
      academicLevelId: "intermediate",
      curriculumVersionId: null,
      subjectId: null,
      competencyId: "c-order",
      teacherId: "tch-1",
      assessmentId: null,
      state: "beginning",
      evidence: "Initial diagnostic",
      feedback: "Needs diaphragm work",
      evaluatedAt: "2026-01-15T00:00:00.000Z",
      createdAt: "2026-01-15T00:00:00.000Z",
    },
  ];

  const outcomes = evaluateStudentLearningOutcomes({
    competencies: [comp],
    competencyHistory: unsortedHistory,
    assessments: [],
    publishedResults: [],
  });
  assert.equal(outcomes.achievedCount, 1);
  assert.equal(outcomes.items[0].latestState, "proficient");

  // Genuine 0% published grade -> triggers below_passing_average (high severity)
  const zeroResult: AssessmentResultDocument = {
    id: "r-zero",
    assessmentId: "a-1",
    studentId: "stu-z",
    programId: "vocals",
    academicLevelId: "intermediate",
    curriculumVersionId: null,
    subjectId: "subj-v",
    classGroupId: "cg-1",
    teacherId: "tch-1",
    rawScore: 0,
    maxScore: 100,
    percentageScore: 0,
    performanceLabel: "Beginning",
    passed: false,
    rubricScores: [],
    publicFeedback: "No performance delivered",
    privateTeacherNotes: "",
    status: "published",
    evaluatedAt: "2026-03-01T10:00:00.000Z",
    publishedAt: "2026-03-01T12:00:00.000Z",
    publishedByUid: "tch-1",
    updatedAt: "2026-03-01T12:00:00.000Z",
  };

  const zeroRisk = computeStudentRiskAndDevelopment({
    studentId: "stu-z",
    assessments: [],
    submissions: [],
    publishedResults: [zeroResult],
    attendance: [],
    competencies: [],
    competencyHistory: [],
    practiceLogs: [],
  });
  assert.equal(zeroRisk.metrics.publishedAveragePercentage, 0);
  assert.equal(zeroRisk.riskLevel, "high");
  assert.ok(zeroRisk.signals.some((s) => s.code === "below_passing_average"));

  // Draft result only -> ignored; returns insufficient_data
  const draftOnly = computeStudentRiskAndDevelopment({
    studentId: "stu-z",
    assessments: [],
    submissions: [],
    publishedResults: [{ ...zeroResult, status: "draft" }],
    attendance: [],
    competencies: [],
    competencyHistory: [],
    practiceLogs: [],
  });
  assert.equal(draftOnly.riskLevel, "insufficient_data");
  assert.equal(draftOnly.metrics.publishedAveragePercentage, null);
});

test("Phase 16.4 QA — Teacher consistency handles missing/inverted timestamps safely and retention handles 100% paused/completed cohorts without divide-by-zero", () => {
  const assessment: AssessmentDocument = {
    title: "Guitar Jury",
    description: "",
    assessmentType: "practical_instrument",
    programId: "guitar",
    academicLevelId: "advanced",
    curriculumVersionId: null,
    subjectId: "subj-g",
    unitId: null,
    topicId: null,
    classGroupId: "cg-g",
    teacherId: "tch-g",
    competencyIds: [],
    evaluationInstructions: "",
    maxScore: 100,
    passingScore: 70,
    weight: 50,
    assessmentDate: "2026-03-01",
    submissionDeadline: null,
    status: "published",
    isInstitutionalTemplate: false,
    createdByUid: "tch-g",
    createdAt: "2026-02-01T00:00:00.000Z",
    updatedAt: "2026-02-01T00:00:00.000Z",
    id: "a-g1",
  };

  // Missing publishedAt & inverted timestamp must yield null turnaround (never NaN or negative)
  const results: AssessmentResultDocument[] = [
    {
      id: "rg1",
      assessmentId: "a-g1",
      studentId: "s1",
      programId: "guitar",
      academicLevelId: "advanced",
      curriculumVersionId: null,
      subjectId: "subj-g",
      classGroupId: "cg-g",
      teacherId: "tch-g",
      rawScore: 80,
      maxScore: 100,
      percentageScore: 80,
      performanceLabel: "Competent",
      passed: true,
      rubricScores: [],
      publicFeedback: "",
      privateTeacherNotes: "",
      status: "published",
      evaluatedAt: "2026-03-05T10:00:00.000Z",
      publishedAt: null,
      publishedByUid: "tch-g",
      updatedAt: "2026-03-05T10:00:00.000Z",
    },
    {
      id: "rg2",
      assessmentId: "a-g1",
      studentId: "s2",
      programId: "guitar",
      academicLevelId: "advanced",
      curriculumVersionId: null,
      subjectId: "subj-g",
      classGroupId: "cg-g",
      teacherId: "tch-g",
      rawScore: 90,
      maxScore: 100,
      percentageScore: 90,
      performanceLabel: "Excellent",
      passed: true,
      rubricScores: [],
      publicFeedback: "",
      privateTeacherNotes: "",
      status: "published",
      evaluatedAt: "2026-03-05T12:00:00.000Z",
      publishedAt: "2026-03-05T08:00:00.000Z", // inverted timestamp
      publishedByUid: "tch-g",
      updatedAt: "2026-03-05T12:00:00.000Z",
    },
  ];

  const rows = computeTeacherEvaluationConsistency({
    assessments: [assessment],
    publishedResults: results,
  });
  assert.equal(rows.length, 1);
  assert.equal(rows[0].avgPublicationTurnaroundHours, null);

  // Retention when 100% of baseline students are pending/completed -> denominator 0 -> insufficient_data
  const periods: AcademicPeriodDocument[] = [
    {
      id: "p1",
      code: "2026-1",
      name: "P1",
      startDate: "2026-01-01",
      endDate: "2026-05-01",
      registrationStartDate: null,
      registrationEndDate: null,
      status: "completed",
      notes: "",
      createdAt: "",
      updatedAt: "",
    },
    {
      id: "p2",
      code: "2026-2",
      name: "P2",
      startDate: "2026-08-01",
      endDate: "2026-12-01",
      registrationStartDate: null,
      registrationEndDate: null,
      status: "active",
      notes: "",
      createdAt: "",
      updatedAt: "",
    },
  ];
  const enrollments: EnrollmentDocument[] = [
    {
      id: "e1",
      studentId: "s-grad",
      programId: "guitar",
      academicLevelId: "advanced",
      modality: "in_person",
      enrollmentDate: "2026-01-05",
      academicPeriodId: "p1",
      enrollmentStatus: "completed",
      paymentStatus: "paid",
      notes: "",
      createdAt: "",
      updatedAt: "",
    },
    {
      id: "e2",
      studentId: "s-pend",
      programId: "guitar",
      academicLevelId: "advanced",
      modality: "online",
      enrollmentDate: "2026-01-05",
      academicPeriodId: "p1",
      enrollmentStatus: "active",
      paymentStatus: "paid",
      notes: "",
      createdAt: "",
      updatedAt: "",
    },
    {
      id: "e3",
      studentId: "s-pend",
      programId: "guitar",
      academicLevelId: "advanced",
      modality: "online",
      enrollmentDate: "2026-08-01",
      academicPeriodId: "p2",
      enrollmentStatus: "pending",
      paymentStatus: "unpaid",
      notes: "",
      createdAt: "",
      updatedAt: "",
    },
  ];

  // Revoked & superseded certificates must NOT inflate active issued count
  const certs = [
    {
      status: "valid",
      credentialCategory: "level_completion",
      snapshot: { programId: "guitar" },
    },
    {
      status: "revoked",
      credentialCategory: "level_completion",
      snapshot: { programId: "guitar" },
    },
    {
      status: "superseded",
      credentialCategory: "level_completion",
      snapshot: { programId: "guitar" },
    },
  ] as unknown as CertificateDocument[];

  const prog = computeInstitutionalProgressionAndRetention({
    academicPeriods: periods,
    enrollments,
    progressionRequests: [],
    certificates: certs,
  });
  assert.equal(prog.retention.status, "insufficient_data");
  assert.equal(prog.retention.retentionRatePct, null);
  assert.equal(prog.retention.explicitlyWithdrawnCount, 0);
  assert.equal(prog.institutionalCertificates.totalIssuedActive, 1);
  assert.equal(prog.institutionalCertificates.revokedCount, 1);
});

test("Phase 16.4 QA — Zero console log leaks across all Phase 16 source files and documentation exists", () => {
  const root = process.cwd();
  const phase16Paths = [
    "src/lib/db/academic-quality-models.ts",
    "src/lib/db/academic-quality.repository.ts",
    "src/lib/quality/learning-outcomes-engine.ts",
    "src/lib/quality/student-risk-and-development-engine.ts",
    "src/lib/quality/academic-quality-monitoring-engine.ts",
    "src/lib/quality/dto-projections.ts",
    "src/components/quality/StudentAcademicExcellenceClient.tsx",
    "src/components/quality/StudentLearningGoalsClient.tsx",
    "src/components/quality/TeacherAcademicQualityClient.tsx",
    "src/components/quality/AcademicDirectorQualityClient.tsx",
  ];
  for (const rel of phase16Paths) {
    const txt = fs.readFileSync(path.join(root, rel), "utf8");
    assert.equal(
      /console\.(log|warn|error|debug)/.test(txt),
      false,
      `Console log found in ${rel}`
    );
  }
  assert.ok(
    fs.existsSync(path.join(root, "docs/ACADEMIC_QUALITY_ASSURANCE.md")),
    "docs/ACADEMIC_QUALITY_ASSURANCE.md must exist"
  );
});
