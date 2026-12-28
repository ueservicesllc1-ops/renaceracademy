import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import {
  assembleOfficialTranscript,
  buildCertificateDedupKey,
  buildPublicVerificationPayload,
  computeSnapshotIntegrityHash,
  evaluateCredentialEligibility,
  evaluateFinancialClearanceGate,
  generateVerificationCode,
  serializeCanonicalSnapshot,
  verifySnapshotIntegrityHash,
} from "../src/lib/certificates/certificates-engine";
import {
  buildCanonicalVerificationUrl,
  generateQrMatrix,
} from "../src/lib/certificates/qr-svg";
import {
  revokeOrReissueCertificateSchema,
  type CertificateDocument,
  type CertificateSnapshotV1,
} from "../src/lib/db/certificates-models";
import { hasPermission } from "../src/lib/auth/permissions";
import { AUDIT_ACTIONS } from "../src/lib/db/models";
import { checkPublicRateLimit, resetPublicRateLimitStore } from "../src/lib/admissions/public-security";

const SAMPLE_SNAPSHOT: CertificateSnapshotV1 = {
  schemaVersion: 1,
  academicLevelId: "beginner",
  academicLevelNameEn: "Beginner",
  academicLevelNameEs: "Principiante",
  certificateNumber: "RMA-2027-LVL-AB12CD",
  completionDate: "2027-05-15",
  courseTitleEn: null,
  courseTitleEs: null,
  credentialCategory: "level_completion_certificate",
  curriculumVersionNumber: 2,
  institutionLocation: "New Jersey, United States",
  institutionName: "RENACER MUSIC ACADEMY",
  issuedDate: "2027-05-20",
  programId: "piano",
  programNameEn: "Piano and Keyboard",
  programNameEs: "Piano y Teclado",
  recognitionNoteEn: null,
  recognitionNoteEs: null,
  recipientFullName: "María José Hernández",
  signatories: [
    { name: "Director One", titleEn: "General Director", titleEs: "Director General" },
  ],
  verificationCode: "RMA-ABCD-EFGH-2345",
};

test("Phase 14 — Five credential categories enforce strict distinct academic eligibility", () => {
  // 1. Digital course completion does NOT satisfy level completion or program graduation
  const levelDenied = evaluateCredentialEligibility({
    credentialCategory: "level_completion_certificate",
    programId: "piano",
    academicLevelId: "beginner",
    courseId: "course_1",
    hasProgramEnrollment: true,
    hasApprovedLevelProgression: false,
    hasPassingPublishedFinalGrade: false,
    hasCompletedDigitalCourse: true,
    studentLifecycleStatus: "active",
    hasActiveOrHistoricalParticipation: true,
    hasRecognitionBasis: false,
  });
  assert.equal(levelDenied.eligible, false);

  // 2. Digital course certificate succeeds when course is completed
  const courseOk = evaluateCredentialEligibility({
    credentialCategory: "digital_course_certificate",
    programId: "piano",
    academicLevelId: null,
    courseId: "course_1",
    hasProgramEnrollment: true,
    hasApprovedLevelProgression: false,
    hasPassingPublishedFinalGrade: false,
    hasCompletedDigitalCourse: true,
    studentLifecycleStatus: "active",
    hasActiveOrHistoricalParticipation: true,
    hasRecognitionBasis: false,
  });
  assert.equal(courseOk.eligible, true);

  // 3. Program graduation diploma requires graduated/alumni lifecycle status
  const gradDenied = evaluateCredentialEligibility({
    credentialCategory: "program_graduation_diploma",
    programId: "piano",
    academicLevelId: "specialization",
    courseId: null,
    hasProgramEnrollment: true,
    hasApprovedLevelProgression: true,
    hasPassingPublishedFinalGrade: true,
    hasCompletedDigitalCourse: false,
    studentLifecycleStatus: "active",
    hasActiveOrHistoricalParticipation: true,
    hasRecognitionBasis: true,
  });
  assert.equal(gradDenied.eligible, false);

  const gradOk = evaluateCredentialEligibility({
    credentialCategory: "program_graduation_diploma",
    programId: "piano",
    academicLevelId: "specialization",
    courseId: null,
    hasProgramEnrollment: true,
    hasApprovedLevelProgression: true,
    hasPassingPublishedFinalGrade: true,
    hasCompletedDigitalCourse: false,
    studentLifecycleStatus: "graduated",
    hasActiveOrHistoricalParticipation: true,
    hasRecognitionBasis: true,
  });
  assert.equal(gradOk.eligible, true);

  // 4. Financial clearance stays separate from academic eligibility
  const warnGate = evaluateFinancialClearanceGate({
    policy: "warn_admin",
    hasOverdueInvoices: true,
    outstandingBalanceCents: 15000,
    actorRole: "academic_director",
  });
  assert.equal(warnGate.canProceed, true);
  assert.ok(warnGate.warning);

  const overrideBlocked = evaluateFinancialClearanceGate({
    policy: "require_director_override",
    hasOverdueInvoices: true,
    outstandingBalanceCents: 15000,
    actorRole: "academic_director",
    overrideReason: "Short",
  });
  assert.equal(overrideBlocked.canProceed, false);

  const overrideApproved = evaluateFinancialClearanceGate({
    policy: "require_director_override",
    hasOverdueInvoices: true,
    outstandingBalanceCents: 15000,
    actorRole: "general_director",
    overrideReason: "Scholarship payment plan approved by General Director",
  });
  assert.equal(overrideApproved.canProceed, true);
  assert.equal(overrideApproved.overrideApplied, true);
});

test("Phase 14 — Canonical JSON serialization, SHA-256 tamper detection, 60-bit codes & QR matrix", () => {
  const c1 = generateVerificationCode();
  const c2 = generateVerificationCode();
  assert.match(c1, /^RMA-[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
  assert.notEqual(c1, c2);

  // Canonical serialization is deterministic and detects any single-character tamper
  const canonicalA = serializeCanonicalSnapshot(SAMPLE_SNAPSHOT);
  const canonicalB = serializeCanonicalSnapshot({ ...SAMPLE_SNAPSHOT });
  assert.equal(canonicalA, canonicalB);

  const hash = computeSnapshotIntegrityHash(SAMPLE_SNAPSHOT);
  assert.equal(hash.length, 64);
  assert.equal(verifySnapshotIntegrityHash(SAMPLE_SNAPSHOT, hash), true);

  const tampered: CertificateSnapshotV1 = {
    ...SAMPLE_SNAPSHOT,
    recipientFullName: "Tampered Name",
  };
  assert.equal(verifySnapshotIntegrityHash(tampered, hash), false);

  // Deduplication key determinism
  assert.equal(
    buildCertificateDedupKey({
      studentId: "stu1",
      credentialCategory: "level_completion_certificate",
      programId: "piano",
      academicLevelId: "beginner",
      courseId: null,
      academicPeriodId: "2027-spring",
    }),
    "stu1::level_completion_certificate::piano::beginner::none::all"
  );

  // QR matrix encodes ONLY canonical HTTPS URL (no student PII)
  const verifyUrl = buildCanonicalVerificationUrl(
    SAMPLE_SNAPSHOT.verificationCode,
    "https://renacermusicacademy.com"
  );
  assert.equal(
    verifyUrl,
    "https://renacermusicacademy.com/verify/RMA-ABCD-EFGH-2345"
  );
  assert.equal(verifyUrl.includes("María"), false);
  const qr = generateQrMatrix(verifyUrl);
  assert.equal(qr.length, 33);
  assert.equal(qr[0].length, 33);
});

test("Phase 14 — Public verification privacy allowlist, rate limiting & revocation validation", () => {
  const hash = computeSnapshotIntegrityHash(SAMPLE_SNAPSHOT);
  const certDoc: CertificateDocument = {
    id: "internal_doc_id_999",
    certificateNumber: SAMPLE_SNAPSHOT.certificateNumber,
    verificationCode: SAMPLE_SNAPSHOT.verificationCode,
    integrityHash: hash,
    credentialCategory: "level_completion_certificate",
    studentId: "internal_student_uid_888",
    programId: "piano",
    academicLevelId: "beginner",
    academicPeriodId: "2027-spring",
    courseId: null,
    sourceProgressionRequestId: "prog_1",
    dedupKey: "k",
    snapshot: SAMPLE_SNAPSHOT,
    status: "valid",
    replacesCertificateId: null,
    replacedByCertificateId: null,
    financialOverrideApproved: false,
    financialOverrideReason: null,
    issuedByUid: "director_uid_777",
    issuedAt: "2027-05-20T12:00:00.000Z",
    revokedByUid: null,
    revokedAt: null,
    revocationReason: "Internal confidential reason",
    createdAt: "2027-05-20T12:00:00.000Z",
    updatedAt: "2027-05-20T12:00:00.000Z",
  };

  const pub = buildPublicVerificationPayload(certDoc);
  assert.equal(pub.integrityVerified, true);
  assert.equal(pub.status, "valid");
  assert.equal("studentId" in pub, false);
  assert.equal("issuedByUid" in pub, false);
  assert.equal("revocationReason" in pub, false);
  assert.equal("id" in pub, false);

  // Revocation requires >= 10 char reason
  assert.equal(
    revokeOrReissueCertificateSchema.safeParse({ action: "revoke", reason: "short" })
      .success,
    false
  );
  assert.equal(
    revokeOrReissueCertificateSchema.safeParse({
      action: "revoke",
      reason: "Issued in error due to clerical typo in level",
    }).success,
    true
  );

  // Public verification rate limiting
  resetPublicRateLimitStore();
  for (let i = 0; i < 2; i++) {
    assert.equal(
      checkPublicRateLimit({
        scope: "public_verify",
        identifier: "198.51.100.5",
        limit: 2,
        windowMs: 60_000,
      }).allowed,
      true
    );
  }
  assert.equal(
    checkPublicRateLimit({
      scope: "public_verify",
      identifier: "198.51.100.5",
      limit: 2,
      windowMs: 60_000,
    }).allowed,
    false
  );
});

test("Phase 14 — Official transcript accuracy, draft/private note exclusion, RBAC & Firestore rules", () => {
  const transcript = assembleOfficialTranscript({
    student: {
      studentCode: "RMA-STU-2027-001",
      fullName: "Lucas Rivera",
      lifecycleStatus: "active",
      preferredLanguage: "es",
    },
    enrollments: [],
    results: [
      {
        id: "r1",
        assessmentId: "a1",
        studentId: "stu1",
        programId: "piano",
        academicLevelId: "beginner",
        curriculumVersionId: null,
        subjectId: "sub1",
        classGroupId: "c1",
        teacherId: "t1",
        rawScore: 92,
        maxScore: 100,
        percentageScore: 92,
        performanceLabel: "Excellent",
        passed: true,
        rubricScores: [],
        publicFeedback: "Well done",
        privateTeacherNotes: "SECRET_TEACHER_NOTE",
        status: "published",
        evaluatedAt: "2027-04-01",
        publishedAt: "2027-04-02",
        publishedByUid: "t1",
        updatedAt: "2027-04-02",
      },
      {
        id: "r2",
        assessmentId: "a2",
        studentId: "stu1",
        programId: "piano",
        academicLevelId: "beginner",
        curriculumVersionId: null,
        subjectId: "sub1",
        classGroupId: "c1",
        teacherId: "t1",
        rawScore: 50,
        maxScore: 100,
        percentageScore: 50,
        performanceLabel: "Needs Improvement",
        passed: false,
        rubricScores: [],
        publicFeedback: "",
        privateTeacherNotes: "UNPUBLISHED_DRAFT",
        status: "draft",
        evaluatedAt: "2027-04-05",
        publishedAt: null,
        publishedByUid: null,
        updatedAt: "2027-04-05",
      },
    ],
    gradebookRecords: [
      {
        id: "c1_stu1",
        classGroupId: "c1",
        studentId: "stu1",
        teacherId: "t1",
        programId: "piano",
        academicLevelId: "beginner",
        weightedPercentage: 0,
        performanceLabel: null,
        passed: null,
        isComplete: false, // Incomplete must stay null, NEVER 0
        completedAssessmentCount: 1,
        totalAssessmentCount: 3,
        updatedAt: "",
      },
    ],
    competencies: [],
    attendance: [],
    progressionRequests: [],
    certificates: [],
  });

  // Draft result excluded; private notes absent
  assert.equal(transcript.publishedGrades.length, 1);
  assert.equal(transcript.publishedGrades[0].percentageScore, 92);
  assert.equal(JSON.stringify(transcript).includes("SECRET_TEACHER_NOTE"), false);
  assert.equal(JSON.stringify(transcript).includes("UNPUBLISHED_DRAFT"), false);

  // Incomplete gradebook stays null (never coerced to 0)
  assert.equal(transcript.gradebookSummaries[0].weightedPercentage, null);
  assert.equal(transcript.attendanceSummary.attendanceRatePercentage, null);

  // RBAC: only leadership can issue/revoke certificates
  assert.equal(hasPermission("academic_director", "certificates:issue"), true);
  assert.equal(hasPermission("general_director", "certificates:revoke"), true);
  assert.equal(hasPermission("admin_staff", "certificates:issue"), false);
  assert.equal(hasPermission("teacher", "certificates:issue"), false);
  assert.equal(hasPermission("student", "certificates:read_self"), true);
  assert.equal(hasPermission("parent", "certificates:read_linked"), true);

  // Audit actions & Firestore rules
  assert.equal(AUDIT_ACTIONS.includes("certificate.issued"), true);
  assert.equal(AUDIT_ACTIONS.includes("certificate.revoked"), true);
  const rules = fs.readFileSync(path.join(process.cwd(), "firestore.rules"), "utf8");
  assert.equal(rules.includes("match /certificates/{certId}"), true);
});
