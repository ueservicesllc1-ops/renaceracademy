import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { getAcademicQualityCopy } from "../src/i18n/academic-quality";
import { ROLE_PORTALS } from "../src/config/navigation";

test("Phase 16.3 — Bilingual ES (default) and EN localization dictionaries are complete and distinct", () => {
  const es = getAcademicQualityCopy("es");
  const en = getAcademicQualityCopy("en");

  assert.notEqual(es.student.progressTitle, en.student.progressTitle);
  assert.notEqual(es.teacher.title, en.teacher.title);
  assert.notEqual(es.director.title, en.director.title);
  assert.ok(es.student.unevaluatedNote.length > 10);
  assert.ok(en.student.unevaluatedNote.length > 10);
  assert.ok(es.director.consistencyWarning.length > 10);
  assert.ok(en.director.consistencyWarning.length > 10);
  assert.ok(es.common.sessionExpired.length > 10);
  assert.ok(en.common.sessionExpired.length > 10);
  assert.ok(es.common.outcomeStatus.unevaluated !== es.common.outcomeStatus.evaluated_below_target);
  assert.ok(en.common.outcomeStatus.unevaluated !== en.common.outcomeStatus.evaluated_below_target);
});

test("Phase 16.3 — Portal server pages enforce strict RBAC and sidebar navigation links resolve cleanly", () => {
  const root = process.cwd();

  const pageChecks = [
    {
      file: "src/app/(platform)/student/progress/page.tsx",
      guard: 'requireRoles(["student"])',
    },
    {
      file: "src/app/(platform)/student/learning-goals/page.tsx",
      guard: 'requireRoles(["student"])',
    },
    {
      file: "src/app/(platform)/teacher/academic-quality/page.tsx",
      guard: 'requireRoles(["teacher"])',
    },
    {
      file: "src/app/(platform)/admin/academic-quality/page.tsx",
      guard: 'requirePermission("quality:read_institutional")',
    },
  ];

  for (const p of pageChecks) {
    const full = path.join(root, p.file);
    assert.ok(fs.existsSync(full), `Missing page: ${p.file}`);
    const txt = fs.readFileSync(full, "utf8");
    assert.ok(txt.includes(p.guard), `${p.file} must enforce ${p.guard}`);
  }

  // Navigation entries exist with proper permission on Admin
  const adminQualityNav = ROLE_PORTALS.admin.navigation.find(
    (n) => n.href === "/admin/academic-quality"
  );
  assert.ok(adminQualityNav);
  assert.equal(adminQualityNav.requiredPermission, "quality:read_institutional");

  assert.ok(
    ROLE_PORTALS.teacher.navigation.some(
      (n) => n.href === "/teacher/academic-quality"
    )
  );
  assert.ok(
    ROLE_PORTALS.student.navigation.some(
      (n) => n.href === "/student/learning-goals"
    )
  );
});

test("Phase 16.3 — Client dashboards use Phase 16.2 APIs exclusively, handle 401/403, and preserve strict privacy boundaries", () => {
  const root = process.cwd();

  const studentProgress = fs.readFileSync(
    path.join(root, "src/components/quality/StudentAcademicExcellenceClient.tsx"),
    "utf8"
  );
  assert.ok(studentProgress.includes("/api/student/academic-development"));
  assert.ok(studentProgress.includes("res.status === 401"));
  assert.ok(studentProgress.includes("res.status === 403"));
  assert.equal(studentProgress.includes("firebase/firestore"), false);
  assert.equal(studentProgress.includes("internalNotes"), false);
  assert.equal(studentProgress.includes("teacherConsistency"), false);
  assert.equal(studentProgress.includes("privateTeacherNotes"), false);

  const studentGoals = fs.readFileSync(
    path.join(root, "src/components/quality/StudentLearningGoalsClient.tsx"),
    "utf8"
  );
  assert.ok(studentGoals.includes("/api/student/learning-goals"));
  assert.ok(studentGoals.includes('g.origin === "student_personal"'));
  assert.equal(studentGoals.includes("firebase/firestore"), false);

  const teacherQuality = fs.readFileSync(
    path.join(root, "src/components/quality/TeacherAcademicQualityClient.tsx"),
    "utf8"
  );
  assert.ok(teacherQuality.includes("/api/teacher/academic-quality"));
  assert.ok(teacherQuality.includes("/api/teacher/learning-goals"));
  assert.ok(teacherQuality.includes("res.status === 401"));
  assert.equal(teacherQuality.includes("firebase/firestore"), false);
  assert.equal(teacherQuality.includes("teacherConsistency"), false);
  assert.equal(teacherQuality.includes("internalNotes"), false);

  const directorQuality = fs.readFileSync(
    path.join(root, "src/components/quality/AcademicDirectorQualityClient.tsx"),
    "utf8"
  );
  assert.ok(directorQuality.includes("/api/admin/academic-quality/overview"));
  assert.ok(directorQuality.includes("/api/admin/academic-quality/interventions"));
  assert.ok(directorQuality.includes("/api/admin/academic-quality/policy"));
  assert.ok(directorQuality.includes("insufficientSampleSize"));
  assert.ok(directorQuality.includes("policyIsDefault"));
  assert.ok(directorQuality.includes("attendanceHighRiskThresholdPct >="));
  assert.equal(directorQuality.includes("firebase/firestore"), false);
});
