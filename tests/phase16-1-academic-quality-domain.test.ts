import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  createCompetencySchema,
  type AcademicPeriodDocument,
  type CompetencyDocument,
  type SubjectDocument,
  type UnitDocument,
} from "../src/lib/db/academic-models";
import {
  DEFAULT_ACADEMIC_QUALITY_POLICY,
  createAcademicInterventionSchema,
  createStudentLearningGoalSchema,
  updateAcademicQualityPolicySchema,
} from "../src/lib/db/academic-quality-models";
import type {
  AcademicProgressionRequestDocument,
  AssessmentDocument,
  AssessmentResultDocument,
  AssessmentSubmissionDocument,
  StudentCompetencyProgressDocument,
} from "../src/lib/db/assessment-models";
import type {
  AttendanceDocument,
  ClassSessionDocument,
} from "../src/lib/db/operations-models";
import type { EnrollmentDocument } from "../src/lib/db/models";
import type { CertificateDocument } from "../src/lib/db/certificates-models";
import {
  evaluateStudentLearningOutcomes,
  identifyRecurringDifficultyAreas,
  resolveCompetencyDomain,
  resolveTargetAchievementState,
} from "../src/lib/quality/learning-outcomes-engine";
import { computeStudentRiskAndDevelopment } from "../src/lib/quality/student-risk-and-development-engine";
import {
  computeCurriculumCoverage,
  computeInstitutionalProgressionAndRetention,
  computeTeacherEvaluationConsistency,
} from "../src/lib/quality/academic-quality-monitoring-engine";
import { hasPermission } from "../src/lib/auth/permissions";

// =============================================================================
// Fixture Builders
// =============================================================================

function makeCompetency(
  overrides: Partial<CompetencyDocument> & { id: string }
): CompetencyDocument {
  return {
    programId: "piano",
    academicLevelId: "beginner",
    category: "technical",
    title: "Major Scales Two Octaves",
    description: "Play C, G, D major scales cleanly",
    measurableCriteria: "Even rhythm at 80 BPM",
    status: "active",
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

function makeAssessment(
  overrides: Partial<AssessmentDocument> & { id: string }
): AssessmentDocument {
  return {
    title: "Practical Scales Jury",
    description: "Evaluate scale technique",
    assessmentType: "practical_instrument",
    programId: "piano",
    academicLevelId: "beginner",
    curriculumVersionId: null,
    subjectId: "subj-piano-tech",
    unitId: "unit-1",
    topicId: null,
    classGroupId: "class-1",
    teacherId: "tch-1",
    competencyIds: ["comp-1"],
    evaluationInstructions: "Play two octaves",
    maxScore: 100,
    passingScore: 70,
    weight: 25,
    assessmentDate: "2026-02-15",
    submissionDeadline: "2026-02-20",
    status: "published",
    isInstitutionalTemplate: false,
    createdByUid: "tch-1",
    createdAt: "2026-02-01T00:00:00.000Z",
    updatedAt: "2026-02-01T00:00:00.000Z",
    ...overrides,
  };
}

function makeResult(
  overrides: Partial<AssessmentResultDocument> & {
    id: string;
    assessmentId: string;
    studentId: string;
  }
): AssessmentResultDocument {
  return {
    programId: "piano",
    academicLevelId: "beginner",
    curriculumVersionId: null,
    subjectId: "subj-piano-tech",
    classGroupId: "class-1",
    teacherId: "tch-1",
    rawScore: 85,
    maxScore: 100,
    percentageScore: 85,
    performanceLabel: "Proficient",
    passed: true,
    rubricScores: [],
    publicFeedback: "Good control",
    privateTeacherNotes: "Internal note",
    status: "published",
    evaluatedAt: "2026-02-21T10:00:00.000Z",
    publishedAt: "2026-02-21T14:00:00.000Z",
    publishedByUid: "tch-1",
    updatedAt: "2026-02-21T14:00:00.000Z",
    ...overrides,
  };
}

// =============================================================================
// 1. Zod Validation & Backward Compatibility
// =============================================================================

test("Phase 16.1 — Zod schemas validate competencies (backward-compatible), policy thresholds, learning goals & interventions", () => {
  // Legacy competency payload without optional Phase 16 fields still passes
  const legacyComp = createCompetencySchema.safeParse({
    programId: "piano",
    academicLevelId: "beginner",
    category: "technical",
    title: "Hand Independence",
    measurableCriteria: "Play melody and bass accompaniment cleanly",
  });
  assert.equal(legacyComp.success, true);

  // Extended competency payload with Phase 16 fields passes
  const extendedComp = createCompetencySchema.safeParse({
    programId: "piano",
    academicLevelId: "beginner",
    subjectId: "subj-1",
    domainType: "practical",
    targetAchievementState: "proficient",
    category: "technical",
    title: "Hand Independence",
    measurableCriteria: "Play melody and bass accompaniment cleanly",
  });
  assert.equal(extendedComp.success, true);

  // Legacy doc defaults cleanly
  const legacyDoc = makeCompetency({ id: "c-legacy" });
  assert.equal(resolveCompetencyDomain(legacyDoc), "integrated");
  assert.equal(resolveTargetAchievementState(legacyDoc), "competent");

  // Policy rejects high-risk attendance threshold >= warning threshold
  const invalidPolicy = updateAcademicQualityPolicySchema.safeParse({
    ...DEFAULT_ACADEMIC_QUALITY_POLICY,
    attendanceHighRiskThresholdPct: 85,
    attendanceWarningThresholdPct: 80,
  });
  assert.equal(invalidPolicy.success, false);

  const validPolicy = updateAcademicQualityPolicySchema.safeParse(
    DEFAULT_ACADEMIC_QUALITY_POLICY
  );
  assert.equal(validPolicy.success, true);

  // Learning goal distinguishes student_personal vs teacher_assigned
  const personalGoal = createStudentLearningGoalSchema.safeParse({
    studentId: "stu-1",
    programId: "piano",
    academicLevelId: "beginner",
    origin: "student_personal",
    domainType: "practical",
    title: "Master C Major Arpeggio at 90 BPM",
  });
  assert.equal(personalGoal.success, true);

  // Intervention requires at least 1 real trigger signal and substantive actionPlan
  const badIntervention = createAcademicInterventionSchema.safeParse({
    studentId: "stu-1",
    programId: "piano",
    academicLevelId: "beginner",
    riskLevelAtOpen: "high",
    triggerSignals: [],
    actionPlan: "short",
    assignedToUid: "tch-1",
  });
  assert.equal(badIntervention.success, false);
});

// =============================================================================
// 2. Learning Outcomes Engine: Unevaluated vs Below-Target, Domain Separation, Recurring Difficulty
// =============================================================================

test("Phase 16.1 — Learning outcomes separate unevaluated from below-target, keep domains separate, and distinguish null vs 0%", () => {
  const comps: CompetencyDocument[] = [
    makeCompetency({
      id: "c-prac-achieved",
      domainType: "practical",
      targetAchievementState: "competent",
      title: "Right-Hand Articulation",
    }),
    makeCompetency({
      id: "c-prac-gap",
      domainType: "practical",
      targetAchievementState: "proficient",
      title: "Syncopated Rhythm Control",
    }),
    makeCompetency({
      id: "c-theo-uneval",
      domainType: "theoretical",
      targetAchievementState: "competent",
      title: "Interval Recognition",
    }),
  ];

  const history: StudentCompetencyProgressDocument[] = [
    {
      id: "h1",
      studentId: "stu-1",
      programId: "piano",
      academicLevelId: "beginner",
      curriculumVersionId: null,
      subjectId: null,
      competencyId: "c-prac-achieved",
      teacherId: "tch-1",
      assessmentId: "a1",
      state: "proficient",
      evidence: "Jury pass",
      feedback: "Strong",
      evaluatedAt: "2026-02-20T00:00:00.000Z",
      createdAt: "2026-02-20T00:00:00.000Z",
    },
    {
      id: "h2",
      studentId: "stu-1",
      programId: "piano",
      academicLevelId: "beginner",
      curriculumVersionId: null,
      subjectId: null,
      competencyId: "c-prac-gap",
      teacherId: "tch-1",
      assessmentId: "a2",
      state: "developing",
      evidence: "Needs metronome work",
      feedback: "Practice subdivisions",
      evaluatedAt: "2026-02-21T00:00:00.000Z",
      createdAt: "2026-02-21T00:00:00.000Z",
    },
  ];

  const assessments = [
    makeAssessment({ id: "a1", competencyIds: ["c-prac-achieved"] }),
    makeAssessment({ id: "a2", competencyIds: ["c-prac-gap"] }),
    makeAssessment({ id: "a3", competencyIds: ["c-theo-uneval"] }),
  ];

  // Published 0% on a2 (actual zero), missing result on a3 (must stay null!)
  const results = [
    makeResult({
      id: "r1",
      assessmentId: "a1",
      studentId: "stu-1",
      rawScore: 90,
      percentageScore: 90,
      passed: true,
    }),
    makeResult({
      id: "r2",
      assessmentId: "a2",
      studentId: "stu-1",
      rawScore: 0,
      percentageScore: 0,
      passed: false,
    }),
  ];

  const summary = evaluateStudentLearningOutcomes({
    competencies: comps,
    competencyHistory: history,
    assessments,
    publishedResults: results,
  });

  assert.equal(summary.achievedCount, 1);
  assert.equal(summary.evaluatedBelowTargetCount, 1);
  assert.equal(summary.unevaluatedCount, 1);
  assert.equal(summary.byDomain.practical.achievedCount, 1);
  assert.equal(summary.byDomain.practical.evaluatedBelowTargetCount, 1);
  assert.equal(summary.byDomain.theoretical.unevaluatedCount, 1);
  assert.equal(summary.byDomain.theoretical.demonstratedMasteryOverEvaluatedPct, null);

  const gapItem = summary.items.find((i) => i.competencyId === "c-prac-gap")!;
  assert.equal(gapItem.linkedPublishedAveragePct, 0); // genuine 0% preserved
  const unevalItem = summary.items.find((i) => i.competencyId === "c-theo-uneval")!;
  assert.equal(unevalItem.status, "unevaluated");
  assert.equal(unevalItem.linkedPublishedAveragePct, null); // missing != 0
});

test("Phase 16.1 — Recurring difficulty areas exclude unevaluated students and enforce sample size", () => {
  const comp = makeCompetency({
    id: "c-diff",
    domainType: "practical",
    targetAchievementState: "competent",
  });
  const students = ["s1", "s2", "s3", "s4", "s5", "s6"];
  // 5 evaluated: 3 developing (60% below target), 2 competent; s6 unevaluated
  const history: StudentCompetencyProgressDocument[] = [
    "s1",
    "s2",
    "s3",
    "s4",
    "s5",
  ].map((sid, idx) => ({
    id: `h-${sid}`,
    studentId: sid,
    programId: "piano",
    academicLevelId: "beginner",
    curriculumVersionId: null,
    subjectId: null,
    competencyId: "c-diff",
    teacherId: "tch-1",
    assessmentId: null,
    state: idx < 3 ? "developing" : "competent",
    evidence: "Eval",
    feedback: "",
    evaluatedAt: "2026-02-20T00:00:00.000Z",
    createdAt: "2026-02-20T00:00:00.000Z",
  }));

  const hotspots = identifyRecurringDifficultyAreas({
    studentIds: students,
    competencies: [comp],
    competencyHistory: history,
    subjects: [] as SubjectDocument[],
    publishedResults: [],
    passingThreshold: 70,
  });

  assert.equal(hotspots.length, 1);
  assert.equal(hotspots[0].evaluatedStudentsCount, 5);
  assert.equal(hotspots[0].unevaluatedStudentsCount, 1);
  assert.equal(hotspots[0].belowTargetRatePct, 60);
});

// =============================================================================
// 3. Student Risk & Development Engine: Empty Data, Multi-Signal, Optional Practice Logs
// =============================================================================

test("Phase 16.1 — Empty dataset returns insufficient_data and missing practice logs NEVER penalize a student", () => {
  const emptyReport = computeStudentRiskAndDevelopment({
    studentId: "stu-new",
    assessments: [],
    submissions: [],
    publishedResults: [],
    attendance: [],
    competencies: [makeCompetency({ id: "c1" })],
    competencyHistory: [],
    practiceLogs: [],
  });

  assert.equal(emptyReport.riskLevel, "insufficient_data");
  assert.equal(emptyReport.advisoryOnly, true);
  assert.equal(emptyReport.automaticSanctionsAllowed, false);
  assert.equal(emptyReport.metrics.publishedAveragePercentage, null);
  assert.equal(emptyReport.metrics.unevaluatedCompetenciesCount, 1);

  // Student with strong grades & attendance but ZERO practice logs -> risk must remain "low"
  const goodAttendance: AttendanceDocument[] = ["2026-02-01", "2026-02-08", "2026-02-15"].map(
    (d, i) => ({
      id: `att-${i}`,
      sessionId: `sess-${i}`,
      classGroupId: "class-1",
      studentId: "stu-good",
      programId: "piano",
      teacherId: "tch-1",
      scheduledDate: d,
      status: "present",
      recordedByUid: "tch-1",
      recordedAt: `${d}T18:00:00.000Z`,
      reason: "",
      administrativeNote: "",
      updatedAt: `${d}T18:00:00.000Z`,
    })
  );

  const healthyNoLogs = computeStudentRiskAndDevelopment({
    studentId: "stu-good",
    assessments: [makeAssessment({ id: "a1" })],
    submissions: [],
    publishedResults: [
      makeResult({
        id: "r1",
        assessmentId: "a1",
        studentId: "stu-good",
        percentageScore: 92,
        passed: true,
      }),
    ],
    attendance: goodAttendance,
    competencies: [],
    competencyHistory: [],
    practiceLogs: [], // empty practice logs!
  });

  assert.equal(healthyNoLogs.riskLevel, "low");
  assert.equal(healthyNoLogs.signals.length, 0);
  assert.equal(healthyNoLogs.practicalProfile.studentDeclaredPractice.isAdvisoryOnly, true);
});

test("Phase 16.1 — Multi-signal risk detects grade decline, consecutive absences, overdue assessments & stalled competencies", () => {
  const assessments = [
    makeAssessment({ id: "a1", submissionDeadline: "2026-01-15" }),
    makeAssessment({ id: "a2", submissionDeadline: "2026-01-22" }),
    makeAssessment({ id: "a3", submissionDeadline: "2026-02-01" }),
    makeAssessment({ id: "a4", submissionDeadline: "2026-02-10" }),
    makeAssessment({ id: "a5", submissionDeadline: "2026-02-12" }),
    makeAssessment({ id: "a6", submissionDeadline: "2026-02-14" }),
  ];

  // Declining trend: 90, 88 -> 62, 58 (avg 74.5, drop -29 pts)
  const results = [
    makeResult({ id: "r1", assessmentId: "a1", studentId: "stu-risk", percentageScore: 90, evaluatedAt: "2026-01-16T10:00:00.000Z" }),
    makeResult({ id: "r2", assessmentId: "a2", studentId: "stu-risk", percentageScore: 88, evaluatedAt: "2026-01-23T10:00:00.000Z" }),
    makeResult({ id: "r3", assessmentId: "a3", studentId: "stu-risk", percentageScore: 62, passed: false, evaluatedAt: "2026-02-02T10:00:00.000Z" }),
    makeResult({
      id: "r4",
      assessmentId: "a4",
      studentId: "stu-risk",
      percentageScore: 58,
      passed: false,
      evaluatedAt: "2026-02-11T10:00:00.000Z",
      rubricScores: [
        { criterionId: "rhythm", pointsAwarded: 12, performanceLevel: "developing", comment: "Rushing tempo" },
      ],
    }),
  ];

  // 3 consecutive unexcused absences
  const attendance: AttendanceDocument[] = [
    "2026-02-01",
    "2026-02-08",
    "2026-02-15",
  ].map((d, i) => ({
    id: `att-${i}`,
    sessionId: `sess-${i}`,
    classGroupId: "class-1",
    studentId: "stu-risk",
    programId: "piano",
    teacherId: "tch-1",
    scheduledDate: d,
    status: "absent",
    recordedByUid: "tch-1",
    recordedAt: `${d}T18:00:00.000Z`,
    reason: "",
    administrativeNote: "",
    updatedAt: `${d}T18:00:00.000Z`,
  }));

  const submissions: AssessmentSubmissionDocument[] = []; // a5 & a6 overdue!

  const comp = makeCompetency({ id: "c-stall", domainType: "practical" });
  const compHistory: StudentCompetencyProgressDocument[] = [
    {
      id: "ch1",
      studentId: "stu-risk",
      programId: "piano",
      academicLevelId: "beginner",
      curriculumVersionId: null,
      subjectId: null,
      competencyId: "c-stall",
      teacherId: "tch-1",
      assessmentId: "a3",
      state: "beginning",
      evidence: "Eval 1",
      feedback: "Work on steady pulse",
      evaluatedAt: "2026-02-02T00:00:00.000Z",
      createdAt: "2026-02-02T00:00:00.000Z",
    },
    {
      id: "ch2",
      studentId: "stu-risk",
      programId: "piano",
      academicLevelId: "beginner",
      curriculumVersionId: null,
      subjectId: null,
      competencyId: "c-stall",
      teacherId: "tch-1",
      assessmentId: "a4",
      state: "developing",
      evidence: "Eval 2",
      feedback: "Still below competent",
      evaluatedAt: "2026-02-11T00:00:00.000Z",
      createdAt: "2026-02-11T00:00:00.000Z",
    },
  ];

  const report = computeStudentRiskAndDevelopment({
    studentId: "stu-risk",
    assessments,
    submissions,
    publishedResults: results,
    attendance,
    competencies: [comp],
    competencyHistory: compHistory,
    practiceLogs: [],
    asOfDate: "2026-02-20",
  });

  assert.equal(report.riskLevel, "high");
  const codes = new Set(report.signals.map((s) => s.code));
  assert.ok(codes.has("declining_grade_trend"));
  assert.ok(codes.has("critical_attendance_drop"));
  assert.ok(codes.has("consecutive_unexcused_absences"));
  assert.ok(codes.has("overdue_or_missing_assessments"));
  assert.ok(codes.has("stalled_required_competencies"));
  assert.equal(report.practicalProfile.rubricDimensions.length, 1);
  assert.equal(report.competencyEvolution[0].history.length, 2);
  assert.ok(report.recommendations.length >= 2);
});

// =============================================================================
// 4. Academic Quality Monitoring: Teacher Consistency, Curriculum Coverage, Retention
// =============================================================================

test("Phase 16.1 — Teacher evaluation consistency isolates equivalent contexts and enforces minimum sample size", () => {
  const aPianoPrac = makeAssessment({
    id: "a-p-prac",
    programId: "piano",
    subjectId: "subj-piano",
    assessmentType: "practical_instrument",
  });
  const aDrumsWritten = makeAssessment({
    id: "a-d-writ",
    programId: "drums",
    subjectId: "subj-drums",
    assessmentType: "written_exam",
  });

  // Teacher A (5 samples, avg 95%) vs Teacher B (5 samples, avg 60%) in SAME context -> variance alert
  // Teacher C (2 samples, avg 40%) in SAME context -> sampleSize < 5 -> varianceAlert MUST be suppressed!
  // Teacher D (5 samples, avg 50%) in DIFFERENT discipline (drums written) -> never compared against piano practical!
  const results: AssessmentResultDocument[] = [
    ...Array.from({ length: 5 }, (_, i) =>
      makeResult({
        id: `ra-${i}`,
        assessmentId: "a-p-prac",
        studentId: `sa-${i}`,
        teacherId: "tch-A",
        programId: "piano",
        subjectId: "subj-piano",
        percentageScore: 95,
      })
    ),
    ...Array.from({ length: 5 }, (_, i) =>
      makeResult({
        id: `rb-${i}`,
        assessmentId: "a-p-prac",
        studentId: `sb-${i}`,
        teacherId: "tch-B",
        programId: "piano",
        subjectId: "subj-piano",
        percentageScore: 60,
        passed: false,
      })
    ),
    ...Array.from({ length: 2 }, (_, i) =>
      makeResult({
        id: `rc-${i}`,
        assessmentId: "a-p-prac",
        studentId: `sc-${i}`,
        teacherId: "tch-C",
        programId: "piano",
        subjectId: "subj-piano",
        percentageScore: 40,
        passed: false,
      })
    ),
    ...Array.from({ length: 5 }, (_, i) =>
      makeResult({
        id: `rd-${i}`,
        assessmentId: "a-d-writ",
        studentId: `sd-${i}`,
        teacherId: "tch-D",
        programId: "drums",
        subjectId: "subj-drums",
        percentageScore: 50,
        passed: false,
      })
    ),
  ];

  const rows = computeTeacherEvaluationConsistency({
    assessments: [aPianoPrac, aDrumsWritten],
    publishedResults: results,
  });

  const rowA = rows.find((r) => r.teacherId === "tch-A")!;
  const rowB = rows.find((r) => r.teacherId === "tch-B")!;
  const rowC = rows.find((r) => r.teacherId === "tch-C")!;
  const rowD = rows.find((r) => r.teacherId === "tch-D")!;

  assert.equal(rowA.varianceAlert, true);
  assert.equal(rowB.varianceAlert, true);
  assert.equal(rowC.sampleSize, 2);
  assert.equal(rowC.insufficientSampleSize, true);
  assert.equal(rowC.varianceAlert, false); // protected by minSampleSizeForConsistency
  assert.equal(rowD.cohortContextMeanPct, null); // single teacher in drums written -> not compared to piano!
  assert.equal(rowD.varianceAlert, false);
});

test("Phase 16.1 — Curriculum coverage classifies insufficient_data, not_taught, taught_not_assessed & assessed_and_completed", () => {
  const units: UnitDocument[] = [
    {
      id: "u-1",
      curriculumId: "cur-1",
      subjectId: "s-1",
      order: 1,
      title: "Posture and Fingering",
      description: "",
      learningObjectives: [],
      estimatedDurationHours: 4,
      requiredMaterials: [],
      practicalActivities: [],
      evaluationCriteria: "",
      createdAt: "",
      updatedAt: "",
    },
    {
      id: "u-2",
      curriculumId: "cur-1",
      subjectId: "s-2",
      order: 2,
      title: "Chord Inversions",
      description: "",
      learningObjectives: [],
      estimatedDurationHours: 4,
      requiredMaterials: [],
      practicalActivities: [],
      evaluationCriteria: "",
      createdAt: "",
      updatedAt: "",
    },
    {
      id: "u-3",
      curriculumId: "cur-2",
      subjectId: "s-3",
      order: 3,
      title: "Improvisation Basics",
      description: "",
      learningObjectives: [],
      estimatedDurationHours: 4,
      requiredMaterials: [],
      practicalActivities: [],
      evaluationCriteria: "",
      createdAt: "",
      updatedAt: "",
    },
  ];

  // Empty operational evidence -> insufficient_data
  const emptyCov = computeCurriculumCoverage({
    units,
    competencies: [makeCompetency({ id: "c1" })],
    sessions: [],
    assessments: [],
  });
  assert.equal(emptyCov.summary.insufficientDataUnits, 3);

  const sessions: ClassSessionDocument[] = [
    {
      id: "sess-1",
      classGroupId: "cg-1",
      scheduleId: null,
      teacherId: "tch-1",
      programId: "piano",
      curriculumId: "cur-1",
      lessonId: null,
      scheduledDate: "2026-02-10",
      startTime: "16:00",
      endTime: "17:00",
      timeZone: "America/New_York",
      startUtc: "",
      endUtc: "",
      modality: "in_person",
      classroomId: null,
      onlineMeetingUrl: null,
      status: "completed",
      deliveryStatus: "completed",
      contentCovered: "Covered Posture and Fingering and Chord Inversions",
      recommendedPractice: "",
      teacherNotes: "",
      administrativeNotes: "",
      createdAt: "",
      updatedAt: "",
    },
  ];

  const assessments = [
    makeAssessment({ id: "a-u1", subjectId: "s-1", unitId: "u-1", competencyIds: ["c1"] }),
  ];

  const cov = computeCurriculumCoverage({
    units,
    competencies: [makeCompetency({ id: "c1" })],
    sessions,
    assessments,
  });

  assert.equal(cov.units.find((u) => u.unitId === "u-1")?.status, "assessed_and_completed");
  assert.equal(cov.units.find((u) => u.unitId === "u-2")?.status, "taught_not_assessed");
  assert.equal(cov.units.find((u) => u.unitId === "u-3")?.status, "not_taught");
});

test("Phase 16.1 — Retention safeguards require comparable periods and never misclassify paused/pending students as abandoned", () => {
  const periods: AcademicPeriodDocument[] = [
    {
      id: "p-2026-1",
      code: "2026-S1",
      name: "Spring 2026",
      startDate: "2026-01-10",
      endDate: "2026-05-30",
      registrationStartDate: null,
      registrationEndDate: null,
      status: "completed",
      notes: "",
      createdAt: "",
      updatedAt: "",
    },
    {
      id: "p-2026-2",
      code: "2026-S2",
      name: "Fall 2026",
      startDate: "2026-08-15",
      endDate: "2026-12-15",
      registrationStartDate: null,
      registrationEndDate: null,
      status: "active",
      notes: "",
      createdAt: "",
      updatedAt: "",
    },
  ];

  const mkEnr = (
    id: string,
    studentId: string,
    periodId: string,
    status: EnrollmentDocument["enrollmentStatus"]
  ): EnrollmentDocument => ({
    id,
    studentId,
    programId: "piano",
    academicLevelId: "beginner",
    modality: "in_person",
    enrollmentDate: "2026-01-10",
    academicPeriodId: periodId,
    enrollmentStatus: status,
    paymentStatus: "paid",
    notes: "",
    createdAt: "",
    updatedAt: "",
  });

  // 4 baseline students:
  // s1: active in p2 (retained)
  // s2: completed in p1 (graduated/completed — NOT attrition)
  // s3: pending in p2 (paused/pending — NEVER classified as abandoned!)
  // s4: explicitly withdrawn in p2 (true attrition)
  const enrollments: EnrollmentDocument[] = [
    mkEnr("e1", "s1", "p-2026-1", "active"),
    mkEnr("e2", "s2", "p-2026-1", "completed"),
    mkEnr("e3", "s3", "p-2026-1", "active"),
    mkEnr("e4", "s4", "p-2026-1", "active"),
    mkEnr("e5", "s1", "p-2026-2", "active"),
    mkEnr("e6", "s3", "p-2026-2", "pending"),
    mkEnr("e7", "s4", "p-2026-2", "withdrawn"),
  ];

  // Single period -> insufficient_data
  const singlePeriod = computeInstitutionalProgressionAndRetention({
    academicPeriods: [periods[0]],
    enrollments,
    progressionRequests: [] as AcademicProgressionRequestDocument[],
    certificates: [] as CertificateDocument[],
  });
  assert.equal(singlePeriod.retention.status, "insufficient_data");
  assert.equal(singlePeriod.retention.retentionRatePct, null);

  // Two comparable periods -> denominator = 4 - 1(completed) - 1(pending) = 2; retained = 1 -> 50%
  const twoPeriods = computeInstitutionalProgressionAndRetention({
    academicPeriods: periods,
    enrollments,
    progressionRequests: [],
    certificates: [],
  });
  assert.equal(twoPeriods.retention.status, "calculated");
  assert.equal(twoPeriods.retention.retainedInComparisonCount, 1);
  assert.equal(twoPeriods.retention.completedOrGraduatedCount, 1);
  assert.equal(twoPeriods.retention.pausedOrPendingExcludedCount, 1);
  assert.equal(twoPeriods.retention.explicitlyWithdrawnCount, 1);
  assert.equal(twoPeriods.retention.retentionRatePct, 50);
});

// =============================================================================
// 5. RBAC Permissions, Firestore Rules & Composite Indexes Verification
// =============================================================================

test("Phase 16.1 — RBAC permissions, Firestore security rules & composite indexes enforce strict isolation", () => {
  // Leadership roles have institutional quality access
  assert.equal(hasPermission("super_admin", "quality:read_institutional"), true);
  assert.equal(hasPermission("general_director", "quality:policy:manage"), true);
  assert.equal(hasPermission("academic_director", "quality:policy:manage"), true);
  assert.equal(hasPermission("academic_coordinator", "quality:read_institutional"), true);
  assert.equal(hasPermission("academic_coordinator", "quality:interventions:manage"), true);
  assert.equal(hasPermission("academic_coordinator", "quality:policy:manage"), false);

  // Ordinary teachers, students, parents, admin_staff must NOT have institutional quality analytics
  for (const role of ["teacher", "student", "parent", "admin_staff"] as const) {
    assert.equal(hasPermission(role, "quality:read_institutional"), false);
    assert.equal(hasPermission(role, "quality:interventions:manage"), false);
    assert.equal(hasPermission(role, "quality:policy:manage"), false);
  }

  // Firestore rules verify deny-client-writes and student/parent exclusion on academicInterventions
  const rules = fs.readFileSync(
    path.join(process.cwd(), "firestore.rules"),
    "utf8"
  );
  assert.ok(rules.includes("match /studentLearningGoals/{goalId}"));
  assert.ok(rules.includes("match /academicInterventions/{interventionId}"));
  const intBlock = rules.slice(
    rules.indexOf("match /academicInterventions/{interventionId}"),
    rules.indexOf("match /auditLogs/{logId}")
  );
  assert.equal(intBlock.includes("isStudent()"), false);
  assert.equal(intBlock.includes("isParent"), false);
  assert.ok(intBlock.includes("allow write: if false;"));

  // Firestore indexes contain all 3 approved Phase 16.1 indexes with zero duplicates
  const idxJson = JSON.parse(
    fs.readFileSync(path.join(process.cwd(), "firestore.indexes.json"), "utf8")
  ) as {
    indexes: Array<{
      collectionGroup: string;
      fields: Array<{ fieldPath: string; order: string }>;
    }>;
  };
  const keys = idxJson.indexes.map(
    (ix) =>
      `${ix.collectionGroup}:${ix.fields.map((f) => `${f.fieldPath}:${f.order}`).join(",")}`
  );
  assert.equal(new Set(keys).size, keys.length, "No duplicate Firestore composite indexes");
  assert.ok(
    keys.includes("studentLearningGoals:studentId:ASCENDING,status:ASCENDING,createdAt:DESCENDING")
  );
  assert.ok(
    keys.includes("academicInterventions:studentId:ASCENDING,status:ASCENDING,createdAt:DESCENDING")
  );
  assert.ok(
    keys.includes("academicInterventions:status:ASCENDING,programId:ASCENDING,createdAt:DESCENDING")
  );
});
