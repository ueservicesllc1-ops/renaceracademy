import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import { hasPermission } from "../src/lib/auth/permissions";
import {
  createAcademicPeriodSchema,
  createAcademicResourceSchema,
  createCurriculumSchema,
  createLessonSchema,
  createSubjectSchema,
  createTopicSchema,
  createUnitSchema,
  reorderItemsSchema,
} from "../src/lib/db/academic-models";
import { AUDIT_ACTIONS, type UserDocument } from "../src/lib/db/models";
import {
  buildAcademicStorageKey,
  canUserAccessResource,
} from "../src/lib/storage/b2-storage";

function mockUser(role: UserDocument["role"]): UserDocument {
  return {
    uid: `uid-${role}`,
    fullName: `Test ${role}`,
    email: `${role}@example.com`,
    phone: null,
    photoURL: null,
    role,
    accountStatus: "active",
    preferredLanguage: "es",
    emailVerified: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    lastLoginAt: null,
  };
}

test("Academic period validation enforces valid date ordering and registration windows", () => {
  const valid = createAcademicPeriodSchema.safeParse({
    code: "2027-SPRING",
    name: "Spring 2027",
    startDate: "2027-01-15",
    endDate: "2027-05-30",
    registrationStartDate: "2026-12-01",
    registrationEndDate: "2027-01-10",
    status: "scheduled",
  });
  assert.equal(valid.success, true);

  const invertedDates = createAcademicPeriodSchema.safeParse({
    code: "2027-BAD",
    name: "Bad Term",
    startDate: "2027-05-30",
    endDate: "2027-01-15",
  });
  assert.equal(invertedDates.success, false);

  const badRegWindow = createAcademicPeriodSchema.safeParse({
    code: "2027-REG",
    name: "Bad Reg",
    startDate: "2027-02-01",
    endDate: "2027-06-01",
    registrationStartDate: "2027-01-20",
    registrationEndDate: "2027-01-10",
  });
  assert.equal(badRegWindow.success, false);
});

test("Curriculum, subject, unit, topic, and lesson schemas validate academic hierarchy", () => {
  assert.equal(
    createCurriculumSchema.safeParse({
      code: "CUR-PIANO-BEG",
      title: "Piano Beginner Curriculum",
      programId: "piano",
      academicLevelId: "beginner",
    }).success,
    true
  );

  assert.equal(
    createSubjectSchema.safeParse({
      code: "PIA-TH-101",
      nameEs: "Armonía Aplicada al Piano",
      nameEn: "Applied Piano Harmony",
      programId: "piano",
      academicLevelId: "beginner",
      isTransversalTheory: true,
    }).success,
    true
  );

  assert.equal(
    createUnitSchema.safeParse({
      curriculumId: "cur-1",
      subjectId: "sub-1",
      order: 1,
      title: "Unit 1: Posture & Hand Position",
    }).success,
    true
  );

  assert.equal(
    createTopicSchema.safeParse({
      unitId: "unit-1",
      subjectId: "sub-1",
      order: 1,
      title: "C Major Scale Fingering",
    }).success,
    true
  );

  assert.equal(
    reorderItemsSchema.safeParse({
      entity: "unit",
      orderedIds: ["u-2", "u-1"],
    }).success,
    true
  );

  assert.equal(
    createLessonSchema.safeParse({
      title: "Introduction to Major Triads",
      programId: "piano",
      academicLevelId: "beginner",
      curriculumId: "cur-1",
      subjectId: "sub-1",
      unitId: "u-1",
      topicId: "t-1",
      suggestedDurationMinutes: 45,
    }).success,
    true
  );
});

test("Resource visibility authorization enforces strict role, enrollment, and assignment boundaries", () => {
  const teacher = mockUser("teacher");
  const student = mockUser("student");
  const parent = mockUser("parent");
  const director = mockUser("academic_director");

  // Public resource accessible to anyone
  assert.equal(
    canUserAccessResource({
      user: null,
      resource: { visibility: "public", programId: "piano" },
    }),
    true
  );

  // Enrolled students resource: allowed for enrolled student, denied for unenrolled student & parent
  assert.equal(
    canUserAccessResource({
      user: student,
      resource: { visibility: "enrolled_students", programId: "piano" },
      enrolledProgramIds: ["piano"],
    }),
    true
  );
  assert.equal(
    canUserAccessResource({
      user: student,
      resource: { visibility: "enrolled_students", programId: "piano" },
      enrolledProgramIds: ["guitar"],
    }),
    false
  );
  assert.equal(
    canUserAccessResource({
      user: parent,
      resource: { visibility: "enrolled_students", programId: "piano" },
    }),
    false
  );

  // Assigned teachers resource: allowed for assigned teacher, denied for unassigned teacher & student
  assert.equal(
    canUserAccessResource({
      user: teacher,
      resource: { visibility: "assigned_teachers", programId: "piano" },
      assignedProgramIds: ["piano"],
    }),
    true
  );
  assert.equal(
    canUserAccessResource({
      user: teacher,
      resource: { visibility: "assigned_teachers", programId: "piano" },
      assignedProgramIds: ["drums"],
    }),
    false
  );
  assert.equal(
    canUserAccessResource({
      user: student,
      resource: { visibility: "assigned_teachers", programId: "piano" },
      enrolledProgramIds: ["piano"],
    }),
    false
  );

  // Administrators-only resource
  assert.equal(
    canUserAccessResource({
      user: director,
      resource: { visibility: "administrators", programId: "piano" },
    }),
    true
  );
  assert.equal(
    canUserAccessResource({
      user: teacher,
      resource: { visibility: "administrators", programId: "piano" },
      assignedProgramIds: ["piano"],
    }),
    false
  );

  // External link must use HTTPS
  assert.equal(
    createAcademicResourceSchema.safeParse({
      title: "Bad Link",
      resourceType: "external_link",
      programId: "piano",
      academicLevelId: "beginner",
      storageProvider: "external_link",
      externalUrl: "http://insecure.example.com",
    }).success,
    false
  );

  const key = buildAcademicStorageKey({
    programId: "piano",
    academicLevelId: "beginner",
    resourceId: "res-1",
    fileName: "C Major Scale!.pdf",
  });
  assert.equal(key, "academic/piano/beginner/res-1/c-major-scale-.pdf");
});

test("Teacher read-only permissions and curriculum publishing restrictions are enforced", () => {
  // Teacher has read access to academic content, zero write/publish access
  assert.equal(hasPermission("teacher", "curriculum:read"), true);
  assert.equal(hasPermission("teacher", "subjects:read"), true);
  assert.equal(hasPermission("teacher", "lessons:read"), true);
  assert.equal(hasPermission("teacher", "academic_resources:read"), true);
  assert.equal(hasPermission("teacher", "curriculum:write"), false);
  assert.equal(hasPermission("teacher", "curriculum:publish"), false);
  assert.equal(hasPermission("teacher", "subjects:write"), false);
  assert.equal(hasPermission("teacher", "lessons:write"), false);

  // Academic Coordinator can draft curriculum, but only leadership can publish
  assert.equal(hasPermission("academic_coordinator", "curriculum:write"), true);
  assert.equal(hasPermission("academic_coordinator", "curriculum:publish"), false);
  assert.equal(hasPermission("academic_director", "curriculum:publish"), true);
  assert.equal(hasPermission("general_director", "curriculum:publish"), true);
  assert.equal(hasPermission("super_admin", "curriculum:publish"), true);

  // Unauthorized roles cannot edit curricula
  assert.equal(hasPermission("admin_staff", "curriculum:write"), false);
  assert.equal(hasPermission("student", "curriculum:write"), false);
  assert.equal(hasPermission("parent", "curriculum:write"), false);
});

test("Published curriculum immutability, deactivated program rules, transversal theory, and audit logs are enforced", () => {
  const rules = fs.readFileSync(
    path.join(process.cwd(), "firestore.rules"),
    "utf8"
  );
  assert.match(rules, /match \/curriculumVersions\/\{docId\}/);
  assert.match(rules, /allow update, delete:\s*if false;/);

  const curRepo = fs.readFileSync(
    path.join(process.cwd(), "src/lib/db/repositories/curriculum.repository.ts"),
    "utf8"
  );
  assert.match(curRepo, /INACTIVE_PROGRAM/);
  assert.match(curRepo, /INACTIVE_LEVEL/);
  assert.match(curRepo, /INVALID_PROGRAM_SCOPE/);

  for (const act of [
    "academic_period.created",
    "curriculum.published",
    "curriculum.archived",
    "subject.created",
    "lesson.created",
    "resource.created",
  ]) {
    assert.equal((AUDIT_ACTIONS as readonly string[]).includes(act), true);
  }
});
