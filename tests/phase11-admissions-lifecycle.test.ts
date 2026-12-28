import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  publicApplicationSchema,
  scheduleInterviewSchema,
  verifyGuardianSchema,
  type ApplicationDocument,
  type OnboardingTaskState,
} from "../src/lib/db/admissions-lifecycle-models";
import {
  buildDuplicateApplicationKey,
  computeAdmissionsMetrics,
  computeOnboardingProgress,
  isMinorApplicant,
  isValidApplicationTransition,
  isValidStudentLifecycleTransition,
  validateDocumentUploadPolicy,
} from "../src/lib/admissions/lifecycle-engine";
import { hasPermission } from "../src/lib/auth/permissions";
import { AUDIT_ACTIONS } from "../src/lib/db/models";

test("Public application validation enforces required fields, anti-spam honeypot, minor detection, and duplicate keys", () => {
  const valid = publicApplicationSchema.safeParse({
    fullLegalName: "Mateo Rivera",
    dateOfBirth: "2002-05-14",
    email: "mateo@example.com",
    phone: "+15551234567",
    residentialAddress: "123 Main St, Newark, NJ",
    country: "United States",
    preferredLanguage: "es",
    programId: "piano",
    instrumentOrSpecialization: "Piano",
    preferredModality: "in_person",
    preferredAcademicLevel: "beginner",
    websiteHp: "",
  });
  assert.equal(valid.success, true);

  // Honeypot filled => spam rejected
  const spam = publicApplicationSchema.safeParse({
    fullLegalName: "Bot User",
    dateOfBirth: "2000-01-01",
    email: "bot@example.com",
    phone: "+15550000000",
    residentialAddress: "Spam Blvd",
    country: "US",
    programId: "piano",
    instrumentOrSpecialization: "Piano",
    websiteHp: "http://spam.example",
  });
  assert.equal(spam.success, false);

  assert.equal(isMinorApplicant("2012-06-01", "2026-09-01"), true);
  assert.equal(isMinorApplicant("2005-06-01", "2026-09-01"), false);

  assert.equal(
    buildDuplicateApplicationKey("Mateo@Example.com", "Piano"),
    buildDuplicateApplicationKey("mateo@example.com", "piano")
  );
});

test("Application status transitions and document upload MIME/size policies are strictly enforced", () => {
  assert.equal(isValidApplicationTransition("submitted", "under_review"), true);
  assert.equal(isValidApplicationTransition("under_review", "accepted"), true);
  assert.equal(isValidApplicationTransition("archived", "submitted"), false);
  assert.equal(isValidApplicationTransition("accepted", "rejected"), false);

  const validPdf = validateDocumentUploadPolicy({
    fileName: "Birth Certificate (Scan).PDF",
    mimeType: "application/pdf",
    fileSizeBytes: 2 * 1024 * 1024,
  });
  assert.equal(validPdf.valid, true);
  assert.equal(validPdf.safeFileName, "birth-certificate-scan-.pdf");

  const badMime = validateDocumentUploadPolicy({
    fileName: "script.exe",
    mimeType: "application/x-msdownload",
    fileSizeBytes: 1024,
  });
  assert.equal(badMime.valid, false);

  const tooLargeDoc = validateDocumentUploadPolicy({
    fileName: "huge.pdf",
    mimeType: "application/pdf",
    fileSizeBytes: 15 * 1024 * 1024,
  });
  assert.equal(tooLargeDoc.valid, false);
});

test("Student lifecycle transitions, onboarding progress, and admissions metrics calculate accurately", () => {
  assert.equal(isValidStudentLifecycleTransition("admitted", "enrolled"), true);
  assert.equal(isValidStudentLifecycleTransition("active", "graduated"), true);
  assert.equal(isValidStudentLifecycleTransition("graduated", "alumni"), true);
  assert.equal(isValidStudentLifecycleTransition("applicant", "graduated"), false);

  const tasks: OnboardingTaskState[] = [
    { key: "application_accepted", label: "Accepted", mandatory: true, completed: true, completedAt: "2026-09-01", completedByUid: "a1", notes: "" },
    { key: "billing_account_created", label: "Billing", mandatory: true, completed: true, completedAt: "2026-09-01", completedByUid: "a1", notes: "" },
    { key: "enrollment_confirmed", label: "Enrollment", mandatory: true, completed: false, completedAt: null, completedByUid: null, notes: "" },
    { key: "initial_orientation_completed", label: "Orientation", mandatory: false, completed: false, completedAt: null, completedByUid: null, notes: "" },
  ];
  const onboarding = computeOnboardingProgress(tasks);
  assert.equal(onboarding.completedMandatoryCount, 2);
  assert.equal(onboarding.totalMandatoryCount, 3);
  assert.equal(onboarding.completionPercentage, 67);
  assert.equal(onboarding.isComplete, false);

  const sampleApps: ApplicationDocument[] = [
    {
      id: "1", trackingCode: "RMA-APP-1", duplicateKey: "a::piano", fullLegalName: "A", preferredName: "",
      dateOfBirth: "2000-01-01", isMinor: false, email: "a@example.com", phone: "123", residentialAddress: "NJ",
      country: "US", preferredLanguage: "es", programId: "piano", instrumentOrSpecialization: "Piano",
      preferredModality: "in_person", preferredAcademicLevel: "beginner", previousMusicalExperience: "",
      musicalGoals: "", preferredSchedule: "", additionalComments: "", guardian: null, status: "accepted",
      assignedReviewerUid: null, internalNotes: "", decisionSummary: "", decidedByUid: "d1", decidedAt: "",
      convertedStudentId: null, convertedEnrollmentId: null, submittedAt: "", createdAt: "", updatedAt: "",
    },
    {
      id: "2", trackingCode: "RMA-APP-2", duplicateKey: "b::guitar", fullLegalName: "B", preferredName: "",
      dateOfBirth: "2000-01-01", isMinor: false, email: "b@example.com", phone: "123", residentialAddress: "NJ",
      country: "US", preferredLanguage: "en", programId: "guitar", instrumentOrSpecialization: "Guitar",
      preferredModality: "online", preferredAcademicLevel: "beginner", previousMusicalExperience: "",
      musicalGoals: "", preferredSchedule: "", additionalComments: "", guardian: null, status: "rejected",
      assignedReviewerUid: null, internalNotes: "", decisionSummary: "", decidedByUid: "d1", decidedAt: "",
      convertedStudentId: null, convertedEnrollmentId: null, submittedAt: "", createdAt: "", updatedAt: "",
    },
  ];
  const metrics = computeAdmissionsMetrics(sampleApps);
  assert.equal(metrics.totalApplications, 2);
  assert.equal(metrics.acceptanceRatePercentage, 50);

  assert.equal(
    scheduleInterviewSchema.safeParse({
      appointmentType: "audition",
      scheduledAtUtc: "2026-09-12T15:00:00Z",
      locationOrMeetingUrl: "Studio A",
      assignedEvaluatorUid: "teacher-1",
    }).success,
    true
  );

  assert.equal(
    verifyGuardianSchema.safeParse({
      studentId: "stu-1",
      fullName: "Carlos Rivera",
      email: "carlos@example.com",
      phone: "+15559876543",
      relationshipType: "Father",
      verificationStatus: "verified",
    }).success,
    true
  );
});

test("Phase 11 RBAC permissions, audit actions, and server-only Firestore rules protect admissions & lifecycle", () => {
  assert.equal(hasPermission("academic_director", "admissions:decide"), true);
  assert.equal(hasPermission("admin_staff", "admissions:decide"), false);
  assert.equal(hasPermission("admin_staff", "admissions:documents:manage"), true);
  assert.equal(hasPermission("student", "admissions:manage"), false);
  assert.equal(hasPermission("parent", "guardians:manage"), false);

  assert.ok(AUDIT_ACTIONS.includes("admission.submitted"));
  assert.ok(AUDIT_ACTIONS.includes("admission.decided"));
  assert.ok(AUDIT_ACTIONS.includes("admission.converted_to_enrollment"));
  assert.ok(AUDIT_ACTIONS.includes("student.lifecycle_changed"));
  assert.ok(AUDIT_ACTIONS.includes("guardian.verified"));

  const rules = fs.readFileSync(path.join(process.cwd(), "firestore.rules"), "utf-8");
  assert.ok(rules.includes("match /admissionDocuments/{docId}"));
  assert.ok(rules.includes("match /studentLifecycleEvents/{evtId}"));
  assert.ok(rules.includes("match /guardianRelationships/{relId}"));
  assert.ok(rules.includes("match /studentOnboarding/{studentId}"));
});
