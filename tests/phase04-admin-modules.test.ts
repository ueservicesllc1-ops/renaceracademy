import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import { hasPermission } from "../src/lib/auth/permissions";
import {
  AUDIT_ACTIONS,
  OFFICIAL_ACADEMIC_LEVEL_IDS,
  OFFICIAL_DEPARTMENT_IDS,
  createEnrollmentSchema,
  createProgramSchema,
  createStudentSchema,
  createTeacherSchema,
  updateAcademicLevelSchema,
  updateInstitutionalSettingsSchema,
  updateStudentSchema,
} from "../src/lib/db/models";

test("Student creation schema validates required fields and supports both account modes", () => {
  const validInvite = createStudentSchema.safeParse({
    firstName: "Mateo",
    lastName: "Gomez",
    email: "mateo@example.com",
    programId: "piano",
    academicLevelId: "initiation",
    modality: "in_person",
    accountMode: "create_invite",
  });
  assert.equal(validInvite.success, true);

  const validLink = createStudentSchema.safeParse({
    firstName: "Mateo",
    lastName: "Gomez",
    email: "mateo@example.com",
    programId: "guitar",
    academicLevelId: "beginner",
    modality: "online",
    accountMode: "link_existing",
  });
  assert.equal(validLink.success, true);

  const invalidEmail = createStudentSchema.safeParse({
    firstName: "Mateo",
    lastName: "Gomez",
    email: "not-an-email",
    programId: "piano",
  });
  assert.equal(invalidEmail.success, false);
});

test("Student and Teacher write permissions enforce strict role boundaries", () => {
  // Student update authorization
  assert.equal(hasPermission("super_admin", "students:write"), true);
  assert.equal(hasPermission("general_director", "students:write"), true);
  assert.equal(hasPermission("academic_director", "students:write"), true);
  assert.equal(hasPermission("admin_staff", "students:write"), true);
  assert.equal(hasPermission("academic_coordinator", "students:write"), false);
  assert.equal(hasPermission("teacher", "students:write"), false);
  assert.equal(hasPermission("student", "students:write"), false);

  // Teacher creation authorization
  assert.equal(hasPermission("super_admin", "teachers:write"), true);
  assert.equal(hasPermission("general_director", "teachers:write"), true);
  assert.equal(hasPermission("academic_director", "teachers:write"), true);
  assert.equal(hasPermission("admin_staff", "teachers:write"), false);
  assert.equal(hasPermission("academic_coordinator", "teachers:write"), false);
  assert.equal(hasPermission("teacher", "teachers:write"), false);

  // Teacher schema requires at least one assigned program
  const missingProg = createTeacherSchema.safeParse({
    firstName: "Elena",
    lastName: "Vargas",
    email: "elena@example.com",
    assignedProgramIds: [],
  });
  assert.equal(missingProg.success, false);
});

test("Program creation enforces official 6 departments and uppercase code format", () => {
  assert.deepEqual([...OFFICIAL_DEPARTMENT_IDS], [
    "piano",
    "guitar",
    "bass",
    "drums",
    "singing",
    "music_production",
  ]);

  const valid = createProgramSchema.safeParse({
    code: "RMA-PIANO",
    slug: "piano",
    departmentId: "piano",
    nameEs: "Piano y Teclado",
    nameEn: "Piano and Keyboard",
    descriptionEs: "Programa oficial de piano y teclado con teoría integrada.",
    descriptionEn: "Official piano and keyboard program with integrated theory.",
  });
  assert.equal(valid.success, true);

  // Reject standalone music_theory, music_direction, worship_leadership
  for (const forbidden of [
    "music_theory",
    "music_direction",
    "worship_leadership",
  ]) {
    const res = createProgramSchema.safeParse({
      code: "RMA-TEST",
      slug: "test-prog",
      departmentId: forbidden,
      nameEs: "Prueba",
      nameEn: "Test",
      descriptionEs: "Descripción de prueba suficientemente larga.",
      descriptionEn: "Test description that is sufficiently long.",
    });
    assert.equal(res.success, false);
  }

  // Reject lowercase program code
  const badCode = createProgramSchema.safeParse({
    code: "rma-piano",
    slug: "piano",
    departmentId: "piano",
    nameEs: "Piano",
    nameEn: "Piano",
    descriptionEs: "Descripción de prueba suficientemente larga.",
    descriptionEn: "Test description that is sufficiently long.",
  });
  assert.equal(badCode.success, false);
});

test("Academic levels maintain 5 protected official IDs and valid update schema", () => {
  assert.deepEqual([...OFFICIAL_ACADEMIC_LEVEL_IDS], [
    "initiation",
    "beginner",
    "intermediate",
    "advanced",
    "specialization",
  ]);
  assert.equal(
    updateAcademicLevelSchema.safeParse({ order: 1, status: "active" }).success,
    true
  );
  assert.equal(
    updateAcademicLevelSchema.safeParse({ order: 0 }).success,
    false
  );
});

test("Enrollment creation schema validates fields and excludes payment clearance", () => {
  const parsed = createEnrollmentSchema.safeParse({
    studentId: "uid-123",
    programId: "piano",
    academicLevelId: "beginner",
    modality: "hybrid",
    enrollmentStatus: "pending",
    paymentStatus: "paid", // must be stripped / not accepted by schema
  });
  assert.equal(parsed.success, true);
  if (parsed.success) {
    assert.equal("paymentStatus" in parsed.data, false);
  }
});

test("Student update schema validates controlled status transitions", () => {
  assert.equal(
    updateStudentSchema.safeParse({ accountStatus: "suspended" }).success,
    true
  );
  assert.equal(
    updateStudentSchema.safeParse({ accountStatus: "deleted_permanently" })
      .success,
    false
  );
});

test("Institutional settings authorization and validation enforce strict controls", () => {
  assert.equal(hasPermission("super_admin", "settings:write"), true);
  assert.equal(hasPermission("general_director", "settings:write"), true);
  assert.equal(hasPermission("academic_director", "settings:write"), false);
  assert.equal(hasPermission("admin_staff", "settings:write"), false);
  assert.equal(hasPermission("academic_coordinator", "settings:write"), false);

  assert.equal(
    updateInstitutionalSettingsSchema.safeParse({
      academyName: "RENACER MUSIC ACADEMY",
      contactEmail: "",
      defaultLanguage: "es",
      supportedLanguages: ["es", "en"],
      timeZone: "America/New_York",
    }).success,
    true
  );

  assert.equal(
    updateInstitutionalSettingsSchema.safeParse({
      academyName: "RENACER MUSIC ACADEMY",
      contactEmail: "not-a-valid-email",
    }).success,
    false
  );
});

test("Audit actions and security rules cover Phase 04 sensitive operations", () => {
  const requiredAuditActions = [
    "student.created",
    "student.updated",
    "teacher.created",
    "teacher.updated",
    "program.created",
    "program.updated",
    "academic_level.updated",
    "admission.reviewed",
    "settings.updated",
    "user.role_changed",
    "user.status_changed",
  ];
  for (const act of requiredAuditActions) {
    assert.equal(
      (AUDIT_ACTIONS as readonly string[]).includes(act),
      true,
      `Missing audit action: ${act}`
    );
  }

  const usersRepo = fs.readFileSync(
    path.join(process.cwd(), "src/lib/db/repositories/users.repository.ts"),
    "utf8"
  );
  assert.match(usersRepo, /LAST_SUPER_ADMIN/);

  const rules = fs.readFileSync(
    path.join(process.cwd(), "firestore.rules"),
    "utf8"
  );
  assert.match(rules, /match \/admissions\/\{admissionId\}/);
  assert.equal(/allow read, write:\s*if request\.auth != null/.test(rules), false);
});
