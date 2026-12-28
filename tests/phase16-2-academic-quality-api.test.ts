import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  DEFAULT_ACADEMIC_QUALITY_POLICY,
  updateAcademicQualityPolicySchema,
  type AcademicInterventionDocument,
  type StudentLearningGoalDocument,
} from "../src/lib/db/academic-quality-models";
import type { AssessmentResultDocument } from "../src/lib/db/assessment-models";
import {
  clampPaginationLimit,
  createInterventionApiSchema,
  mergeAcademicQualityPolicy,
  partialAcademicQualityPolicySchema,
  projectInterventionForLeadership,
  projectInterventionForTeacher,
  projectLearningGoalForStaff,
  projectLearningGoalForStudentOrParent,
  projectPublishedFeedbackForStudent,
  studentCreatePersonalGoalSchema,
  studentUpdatePersonalGoalSchema,
  teacherCreateLearningGoalSchema,
  teacherUpdateInterventionApiSchema,
  teacherUpdateLearningGoalSchema,
} from "../src/lib/quality/dto-projections";

// =============================================================================
// 1. DTO Privacy & Field-Level Projections
// =============================================================================

test("Phase 16.2 — Student/Parent DTO projections strip staff attribution, private teacher notes, and draft grades", () => {
  const goalDoc: StudentLearningGoalDocument = {
    id: "g-1",
    studentId: "stu-1",
    programId: "piano",
    academicLevelId: "beginner",
    subjectId: "subj-1",
    competencyId: "comp-1",
    domainType: "practical",
    origin: "teacher_assigned",
    title: "Even 8th-note phrasing",
    description: "Practice with metronome at 72 BPM",
    targetDate: "2026-04-01",
    status: "achieved",
    publicGuidance: "Focus on relaxed wrist",
    createdByUid: "tch-secret-uid",
    createdByRole: "teacher",
    verifiedByUid: "tch-secret-uid",
    verifiedAt: "2026-03-20T12:00:00.000Z",
    verificationHistory: [
      {
        verifiedByUid: "tch-secret-uid",
        verifiedByRole: "teacher",
        verifiedAt: "2026-03-20T12:00:00.000Z",
        previousStatus: "in_progress",
        newStatus: "achieved",
        verificationNotes: "Verified in jury",
      },
    ],
    achievedAt: "2026-03-20T12:00:00.000Z",
    createdAt: "2026-03-01T00:00:00.000Z",
    updatedAt: "2026-03-20T12:00:00.000Z",
  };

  const studentDto = projectLearningGoalForStudentOrParent(goalDoc);
  assert.equal(studentDto.isTeacherVerified, true);
  assert.equal("createdByUid" in studentDto, false);
  assert.equal("verifiedByUid" in studentDto, false);
  assert.equal("verificationHistory" in studentDto, false);

  const staffDto = projectLearningGoalForStaff(goalDoc);
  assert.equal(staffDto.createdByUid, "tch-secret-uid");
  assert.equal(staffDto.verificationHistory.length, 1);

  // Published feedback projection excludes drafts & privateTeacherNotes
  const results: AssessmentResultDocument[] = [
    {
      id: "r1",
      assessmentId: "a1",
      studentId: "stu-1",
      programId: "piano",
      academicLevelId: "beginner",
      curriculumVersionId: null,
      subjectId: "subj-1",
      classGroupId: "cg-1",
      teacherId: "tch-1",
      rawScore: 88,
      maxScore: 100,
      percentageScore: 88,
      performanceLabel: "Proficient",
      passed: true,
      rubricScores: [],
      publicFeedback: "Expressive dynamics",
      privateTeacherNotes: "CONFIDENTIAL_TEACHER_NOTE",
      status: "published",
      evaluatedAt: "2026-03-10T00:00:00.000Z",
      publishedAt: "2026-03-11T00:00:00.000Z",
      publishedByUid: "tch-1",
      updatedAt: "2026-03-11T00:00:00.000Z",
    },
    {
      id: "r2",
      assessmentId: "a2",
      studentId: "stu-1",
      programId: "piano",
      academicLevelId: "beginner",
      curriculumVersionId: null,
      subjectId: "subj-1",
      classGroupId: "cg-1",
      teacherId: "tch-1",
      rawScore: 45,
      maxScore: 100,
      percentageScore: 45,
      performanceLabel: "Beginning",
      passed: false,
      rubricScores: [],
      publicFeedback: "Draft feedback",
      privateTeacherNotes: "DRAFT_PRIVATE_NOTE",
      status: "draft",
      evaluatedAt: "2026-03-12T00:00:00.000Z",
      publishedAt: null,
      publishedByUid: null,
      updatedAt: "2026-03-12T00:00:00.000Z",
    },
  ];

  const projectedFeedback = projectPublishedFeedbackForStudent(results);
  assert.equal(projectedFeedback.length, 1);
  assert.equal(projectedFeedback[0].assessmentId, "a1");
  assert.equal("privateTeacherNotes" in projectedFeedback[0], false);
  assert.equal(JSON.stringify(projectedFeedback).includes("CONFIDENTIAL_TEACHER_NOTE"), false);
  assert.equal(JSON.stringify(projectedFeedback).includes("DRAFT_PRIVATE_NOTE"), false);
});

test("Phase 16.2 — Intervention DTO strictly strips internalNotes for teachers while preserving for leadership", () => {
  const intervention: AcademicInterventionDocument = {
    id: "int-1",
    studentId: "stu-1",
    programId: "piano",
    academicLevelId: "beginner",
    classGroupId: "cg-1",
    riskLevelAtOpen: "high",
    triggerSignals: ["consecutive_unexcused_absences"],
    actionPlan: "Schedule 1:1 mentoring session and review practice plan",
    assignedToUid: "tch-1",
    followUpDate: "2026-04-10",
    status: "open",
    outcomeSummary: "",
    internalNotes: "SENSITIVE_DIRECTOR_INTERNAL_NOTE",
    openedByUid: "dir-1",
    resolvedByUid: null,
    resolvedAt: null,
    createdAt: "2026-03-15T00:00:00.000Z",
    updatedAt: "2026-03-15T00:00:00.000Z",
  };

  const teacherView = projectInterventionForTeacher(intervention);
  assert.equal("internalNotes" in teacherView, false);
  assert.equal(JSON.stringify(teacherView).includes("SENSITIVE_DIRECTOR_INTERNAL_NOTE"), false);

  const leadershipView = projectInterventionForLeadership(intervention);
  assert.equal(leadershipView.internalNotes, "SENSITIVE_DIRECTOR_INTERNAL_NOTE");
});

// =============================================================================
// 2. Strict Mass-Assignment & Privilege Escalation Rejection
// =============================================================================

test("Phase 16.2 — Strict Zod schemas block mass assignment on student goals and teacher interventions", () => {
  // Student cannot inject origin, studentId, or verifiedByUid
  const studentOriginInject = studentCreatePersonalGoalSchema.safeParse({
    programId: "piano",
    academicLevelId: "beginner",
    title: "My personal goal",
    origin: "teacher_assigned",
  });
  assert.equal(studentOriginInject.success, false);

  const studentIdInject = studentCreatePersonalGoalSchema.safeParse({
    programId: "piano",
    academicLevelId: "beginner",
    title: "My personal goal",
    studentId: "other-student",
  });
  assert.equal(studentIdInject.success, false);

  // Student cannot self-mark goal as achieved/verified or inject publicGuidance
  const studentSelfVerify = studentUpdatePersonalGoalSchema.safeParse({
    goalId: "g-1",
    status: "achieved",
  });
  assert.equal(studentSelfVerify.success, false);

  // Valid student personal goal creation & update pass
  assert.equal(
    studentCreatePersonalGoalSchema.safeParse({
      programId: "piano",
      academicLevelId: "beginner",
      title: "Practice scales daily",
    }).success,
    true
  );
  assert.equal(
    studentUpdatePersonalGoalSchema.safeParse({
      goalId: "g-1",
      status: "in_progress",
    }).success,
    true
  );

  // Teacher goal creation & verification schemas accept valid staff payloads
  assert.equal(
    teacherCreateLearningGoalSchema.safeParse({
      studentId: "stu-1",
      programId: "piano",
      academicLevelId: "beginner",
      title: "Play Hanon #1 evenly",
      publicGuidance: "Keep fingers curved",
    }).success,
    true
  );
  assert.equal(
    teacherUpdateLearningGoalSchema.safeParse({
      goalId: "g-1",
      status: "achieved",
      verificationNotes: "Demonstrated cleanly in class",
    }).success,
    true
  );

  // Teacher cannot edit internalNotes, reassign, or close/resolve interventions
  assert.equal(
    teacherUpdateInterventionApiSchema.safeParse({
      interventionId: "int-1",
      internalNotes: "Attempted overwrite",
    }).success,
    false
  );
  assert.equal(
    teacherUpdateInterventionApiSchema.safeParse({
      interventionId: "int-1",
      status: "resolved",
    }).success,
    false
  );
  assert.equal(
    teacherUpdateInterventionApiSchema.safeParse({
      interventionId: "int-1",
      status: "monitoring",
      outcomeSummary: "Student attended makeup and improved rhythm",
    }).success,
    true
  );

  // Leadership intervention creation requires real trigger signals
  assert.equal(
    createInterventionApiSchema.safeParse({
      studentId: "stu-1",
      programId: "piano",
      academicLevelId: "beginner",
      riskLevelAtOpen: "moderate",
      triggerSignals: ["low_attendance_warning"],
      actionPlan: "Contact student and review weekly class schedule",
      assignedToUid: "tch-1",
    }).success,
    true
  );
});

// =============================================================================
// 3. Policy Partial Merge, Cross-Field Validation & Pagination Clamping
// =============================================================================

test("Phase 16.2 — Policy merge preserves unspecified fields and rejects cross-field threshold inversions", () => {
  const patchParsed = partialAcademicQualityPolicySchema.safeParse({
    minSampleSizeForConsistency: 8,
  });
  assert.equal(patchParsed.success, true);

  const merged = mergeAcademicQualityPolicy(
    DEFAULT_ACADEMIC_QUALITY_POLICY,
    patchParsed.data!
  );
  assert.equal(merged.minSampleSizeForConsistency, 8);
  assert.equal(
    merged.attendanceWarningThresholdPct,
    DEFAULT_ACADEMIC_QUALITY_POLICY.attendanceWarningThresholdPct
  );
  assert.equal(updateAcademicQualityPolicySchema.safeParse(merged).success, true);

  // Setting highRisk >= existing warning (80) must fail merged validation
  const badPatch = partialAcademicQualityPolicySchema.safeParse({
    attendanceHighRiskThresholdPct: 82,
  });
  assert.equal(badPatch.success, true);
  const badMerged = mergeAcademicQualityPolicy(
    DEFAULT_ACADEMIC_QUALITY_POLICY,
    badPatch.data!
  );
  assert.equal(updateAcademicQualityPolicySchema.safeParse(badMerged).success, false);

  // Pagination bounds
  assert.equal(clampPaginationLimit(undefined, 25, 100), 25);
  assert.equal(clampPaginationLimit("-5", 25, 100), 25);
  assert.equal(clampPaginationLimit("9999", 25, 100), 100);
  assert.equal(clampPaginationLimit("40", 25, 100), 40);
});

// =============================================================================
// 4. Route Authorization, Audit Logging & Scope Verification Across All 7 Groups
// =============================================================================

test("Phase 16.2 — All 7 API endpoint groups enforce server-side auth, isolation, audit logging, and Phase 16.2 scope limits", () => {
  const root = process.cwd();

  const expectedRoutes = [
    {
      file: "src/app/api/student/academic-development/route.ts",
      mustContain: ['requireRoles(["student"])', "buildStudentAcademicDevelopmentPayload"],
    },
    {
      file: "src/app/api/student/learning-goals/route.ts",
      mustContain: [
        'requireRoles(["student"])',
        'origin: "student_personal"',
        'existing.studentId !== user.uid',
        'existing.origin !== "student_personal"',
      ],
    },
    {
      file: "src/app/api/teacher/academic-quality/route.ts",
      mustContain: ['requireRoles(["teacher"])', "buildTeacherAcademicQualityPayload"],
    },
    {
      file: "src/app/api/teacher/learning-goals/route.ts",
      mustContain: [
        "resolveTeacherActiveScope",
        'checkUserPermission(user, "quality:interventions:manage")',
        "isStaffVerification: true",
      ],
    },
    {
      file: "src/app/api/admin/academic-quality/overview/route.ts",
      mustContain: ['requirePermission("quality:read_institutional")'],
    },
    {
      file: "src/app/api/admin/academic-quality/interventions/route.ts",
      mustContain: [
        'requirePermission("quality:interventions:manage")',
        "resolveTeacherActiveScope",
        "projectInterventionForTeacher",
        "projectInterventionForLeadership",
      ],
    },
    {
      file: "src/app/api/admin/academic-quality/policy/route.ts",
      mustContain: [
        'requirePermission("quality:read_institutional")',
        'requirePermission("quality:policy:manage")',
      ],
    },
  ];

  for (const r of expectedRoutes) {
    const full = path.join(root, r.file);
    assert.ok(fs.existsSync(full), `Missing Phase 16.2 route: ${r.file}`);
    const txt = fs.readFileSync(full, "utf8");
    for (const token of r.mustContain) {
      assert.ok(txt.includes(token), `${r.file} must contain ${token}`);
    }
  }

  // Verify all 7 audit actions are wired in academic-quality.repository.ts
  const repoTxt = fs.readFileSync(
    path.join(root, "src/lib/db/academic-quality.repository.ts"),
    "utf8"
  );
  for (const action of [
    "learning_goal.created",
    "learning_goal.updated",
    "learning_goal.verified",
    "intervention.opened",
    "intervention.updated",
    "intervention.resolved",
    "academic_quality_policy.updated",
  ]) {
    assert.ok(
      repoTxt.includes(`"${action}"`),
      `Repository must emit audit action ${action}`
    );
  }
  assert.ok(repoTxt.includes("runTransaction"), "Policy update must use Firestore transaction");
});
