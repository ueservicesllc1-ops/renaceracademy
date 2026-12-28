import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import {
  ACCOUNT_STATUSES,
  OFFICIAL_ROLES,
  PUBLIC_REGISTRATION_ROLES,
  canRoleAccessPortal,
  getDashboardPathForRole,
  isAccountAccessible,
  isPublicRegistrationRole,
} from "../src/lib/auth/roles";
import {
  hasAllPermissions,
  hasPermission,
} from "../src/lib/auth/permissions";
import {
  loginInputSchema,
  passwordResetInputSchema,
  registerInputSchema,
  registerProfileSyncSchema,
} from "../src/lib/db/models";
import { isEmulatorModeEnabled } from "../src/lib/env";

test("Official roles include all 8 required institutional roles", () => {
  assert.deepEqual([...OFFICIAL_ROLES], [
    "super_admin",
    "general_director",
    "academic_director",
    "admin_staff",
    "academic_coordinator",
    "teacher",
    "student",
    "parent",
  ]);
});

test("Public registration strictly forbids privileged roles", () => {
  assert.deepEqual([...PUBLIC_REGISTRATION_ROLES], ["student", "parent"]);
  assert.equal(isPublicRegistrationRole("student"), true);
  assert.equal(isPublicRegistrationRole("parent"), true);
  assert.equal(isPublicRegistrationRole("super_admin"), false);
  assert.equal(isPublicRegistrationRole("general_director"), false);
  assert.equal(isPublicRegistrationRole("academic_director"), false);
  assert.equal(isPublicRegistrationRole("admin_staff"), false);
  assert.equal(isPublicRegistrationRole("academic_coordinator"), false);
  assert.equal(isPublicRegistrationRole("teacher"), false);

  const attempt = registerProfileSyncSchema.safeParse({
    fullName: "Privileged Attempt",
    accountType: "super_admin",
    preferredLanguage: "es",
  });
  assert.equal(attempt.success, false);
});

test("Registration, login, and password reset schemas validate inputs cleanly", () => {
  const validReg = registerInputSchema.safeParse({
    fullName: "Sofía Morales",
    email: "sofia@example.com",
    password: "StrongPassword123",
    confirmPassword: "StrongPassword123",
    phone: "555-0100",
    accountType: "student",
    preferredLanguage: "es",
    acceptedTerms: true,
  });
  assert.equal(validReg.success, true);

  const mismatchedReg = registerInputSchema.safeParse({
    fullName: "Sofía Morales",
    email: "sofia@example.com",
    password: "StrongPassword123",
    confirmPassword: "DifferentPassword",
    accountType: "student",
    preferredLanguage: "es",
    acceptedTerms: true,
  });
  assert.equal(mismatchedReg.success, false);

  assert.equal(
    loginInputSchema.safeParse({ email: "user@example.com", password: "secret" })
      .success,
    true
  );
  assert.equal(
    passwordResetInputSchema.safeParse({ email: "invalid-email" }).success,
    false
  );
});

test("RBAC permission matrix enforces least privilege across all 8 roles", () => {
  // super_admin has full access
  assert.equal(
    hasAllPermissions("super_admin", [
      "users:manage_privileged_roles",
      "finance:write",
      "audit_logs:read",
      "system:configure",
    ]),
    true
  );

  // general_director has finance + audit read, but cannot configure system or change super_admin privileged roles
  assert.equal(hasPermission("general_director", "finance:write"), true);
  assert.equal(hasPermission("general_director", "audit_logs:read"), true);
  assert.equal(hasPermission("general_director", "system:configure"), false);

  // academic_director has academic permissions, no unrestricted finance or privileged role changes
  assert.equal(hasPermission("academic_director", "curriculum:write"), true);
  assert.equal(hasPermission("academic_director", "finance:write"), false);
  assert.equal(
    hasPermission("academic_director", "users:manage_privileged_roles"),
    false
  );

  // admin_staff cannot modify privileged roles or write finance
  assert.equal(
    hasPermission("admin_staff", "users:manage_privileged_roles"),
    false
  );
  assert.equal(hasPermission("admin_staff", "finance:write"), false);

  // teacher can only read assigned students, never all students
  assert.equal(hasPermission("teacher", "students:read_assigned"), true);
  assert.equal(hasPermission("teacher", "students:read_all"), false);

  // student can only read self
  assert.equal(hasPermission("student", "students:read_self"), true);
  assert.equal(hasPermission("student", "students:read_all"), false);

  // parent can only read linked students
  assert.equal(hasPermission("parent", "students:read_linked"), true);
  assert.equal(hasPermission("parent", "students:read_all"), false);
});

test("Portal access and redirection enforce strict role boundaries", () => {
  assert.equal(getDashboardPathForRole("super_admin"), "/admin");
  assert.equal(getDashboardPathForRole("academic_coordinator"), "/admin");
  assert.equal(getDashboardPathForRole("teacher"), "/teacher");
  assert.equal(getDashboardPathForRole("student"), "/student");
  assert.equal(getDashboardPathForRole("parent"), "/parent");

  assert.equal(canRoleAccessPortal("student", "admin"), false);
  assert.equal(canRoleAccessPortal("student", "teacher"), false);
  assert.equal(canRoleAccessPortal("student", "parent"), false);
  assert.equal(canRoleAccessPortal("student", "student"), true);

  assert.equal(canRoleAccessPortal("parent", "student"), false);
  assert.equal(canRoleAccessPortal("parent", "parent"), true);

  assert.equal(canRoleAccessPortal("teacher", "admin"), false);
  assert.equal(canRoleAccessPortal("teacher", "teacher"), true);

  assert.equal(canRoleAccessPortal("super_admin", "admin"), true);
  assert.equal(canRoleAccessPortal("super_admin", "teacher"), true);
});

test("Account status restrictions block suspended and disabled accounts", () => {
  assert.deepEqual([...ACCOUNT_STATUSES], [
    "pending",
    "active",
    "suspended",
    "disabled",
  ]);
  assert.equal(isAccountAccessible("active"), true);
  assert.equal(isAccountAccessible("pending"), true);
  assert.equal(isAccountAccessible("suspended"), false);
  assert.equal(isAccountAccessible("disabled"), false);
});

test("Environment separation prevents emulator mode in production", () => {
  const prevNodeEnv = process.env.NODE_ENV;
  const prevEmu = process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATORS;
  try {
    (process.env as Record<string, string>).NODE_ENV = "production";
    process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATORS = "true";
    assert.equal(isEmulatorModeEnabled(), false);
  } finally {
    if (prevNodeEnv !== undefined) {
      (process.env as Record<string, string>).NODE_ENV = prevNodeEnv;
    }
    if (prevEmu !== undefined) {
      process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATORS = prevEmu;
    } else {
      delete process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATORS;
    }
  }
});

test("Firestore Security Rules enforce deny-by-default and reject permissive patterns", () => {
  const rulesPath = path.join(process.cwd(), "firestore.rules");
  const rules = fs.readFileSync(rulesPath, "utf8");

  assert.match(rules, /rules_version\s*=\s*'2';/);
  assert.match(rules, /match \/users\/\{uid\}/);
  assert.match(rules, /match \/students\/\{studentId\}/);
  assert.match(rules, /match \/teachers\/\{teacherId\}/);
  assert.match(rules, /match \/parents\/\{parentId\}/);
  assert.match(rules, /match \/departments\/\{departmentId\}/);
  assert.match(rules, /match \/programs\/\{programId\}/);
  assert.match(rules, /match \/academicLevels\/\{levelId\}/);
  assert.match(rules, /match \/enrollments\/\{enrollmentId\}/);
  assert.match(rules, /match \/auditLogs\/\{logId\}/);
  assert.match(rules, /allow create, update, delete:\s*if false;/);
  assert.match(rules, /match \/\{document=\*\*\}\s*\{\s*allow read, write:\s*if false;/);
  assert.match(rules, /isParentLinkedToStudent/);
  assert.match(rules, /isTeacherAssignedToStudent/);
  assert.match(rules, /validSelfUserUpdate/);

  // Must NOT contain permissive catch-all rule
  assert.equal(/allow read, write:\s*if request\.auth != null/.test(rules), false);
});
