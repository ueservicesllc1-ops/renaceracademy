import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import {
  classifyTeacherAssignmentState,
  filterTeacherRoster,
  sanitizeSessionForFamilyOrStudent,
  studentSelfProfileUpdateSchema,
  type TeacherRosterStudentRow,
} from "../src/lib/portals/portal-unification";
import { ROLE_PORTALS } from "../src/config/navigation";
import { AUDIT_ACTIONS } from "../src/lib/db/models";
import type { ClassSessionDocument } from "../src/lib/db/operations-models";

test("Phase 15 — Student self-profile schema enforces strict allowlist & blocks privilege escalation", () => {
  // Valid allowed self-service fields
  const ok = studentSelfProfileUpdateSchema.safeParse({
    phone: "+1-201-555-0199",
    address: "123 Music Ave, Newark, NJ",
    preferredLanguage: "en",
  });
  assert.equal(ok.success, true);

  // Rejects role escalation, enrollmentStatus, accountStatus, academicProgramIds
  assert.equal(
    studentSelfProfileUpdateSchema.safeParse({
      phone: "+1-201-555-0199",
      role: "super_admin",
    }).success,
    false
  );
  assert.equal(
    studentSelfProfileUpdateSchema.safeParse({
      enrollmentStatus: "active",
    }).success,
    false
  );
  assert.equal(
    studentSelfProfileUpdateSchema.safeParse({
      academicProgramIds: ["piano"],
    }).success,
    false
  );
  assert.equal(AUDIT_ACTIONS.includes("student.profile_self_updated"), true);
});

test("Phase 15 — Teacher 5-state assignment classifier & 5-dimension roster filter", () => {
  assert.equal(
    classifyTeacherAssignmentState({ submission: null, result: null }),
    "not_submitted"
  );
  assert.equal(
    classifyTeacherAssignmentState({
      submission: { status: "submitted" },
      result: null,
    }),
    "awaiting_review"
  );
  assert.equal(
    classifyTeacherAssignmentState({
      submission: { status: "late" },
      result: null,
    }),
    "awaiting_review"
  );
  assert.equal(
    classifyTeacherAssignmentState({
      submission: { status: "under_review" },
      result: { status: "draft" },
    }),
    "reviewed"
  );
  assert.equal(
    classifyTeacherAssignmentState({
      submission: { status: "returned_for_revision" },
      result: null,
    }),
    "returned_for_revision"
  );
  assert.equal(
    classifyTeacherAssignmentState({
      submission: { status: "evaluated" },
      result: { status: "published" },
    }),
    "graded_published"
  );

  const roster: TeacherRosterStudentRow[] = [
    {
      studentId: "s1",
      studentCode: "RMA-STU-001",
      fullName: "Elena Cruz",
      programId: "piano",
      academicLevelId: "beginner",
      classGroupId: "cls_p1",
      classGroupName: "Piano Beginner A",
      modality: "in_person",
      enrollmentStatus: "active",
      attendanceRatePercentage: 95,
      practiceMinutesLast30Days: 240,
    },
    {
      studentId: "s2",
      studentCode: "RMA-STU-002",
      fullName: "Mateo Silva",
      programId: "guitar",
      academicLevelId: "intermediate",
      classGroupId: "cls_g1",
      classGroupName: "Guitar Int B",
      modality: "online",
      enrollmentStatus: "pending",
      attendanceRatePercentage: 80,
      practiceMinutesLast30Days: 120,
    },
  ];

  assert.equal(filterTeacherRoster(roster, { programId: "piano" }).length, 1);
  assert.equal(
    filterTeacherRoster(roster, { academicLevelId: "intermediate" }).length,
    1
  );
  assert.equal(filterTeacherRoster(roster, { classGroupId: "cls_p1" }).length, 1);
  assert.equal(
    filterTeacherRoster(roster, { enrollmentStatus: "pending" }).length,
    1
  );
  assert.equal(filterTeacherRoster(roster, { search: "elena" }).length, 1);
  assert.equal(filterTeacherRoster(roster, { search: "RMA-STU-002" }).length, 1);
});

test("Phase 15 — Session sanitizer preserves substitute, cancelled, makeup states & gates online meeting links", () => {
  const baseSession: ClassSessionDocument = {
    id: "sess_1",
    classGroupId: "cls_1",
    scheduleId: "sch_1",
    teacherId: "t_primary",
    substituteTeacherId: "t_sub",
    sessionType: "makeup",
    programId: "piano",
    curriculumId: "cur_1",
    lessonId: null,
    scheduledDate: "2027-04-12",
    startTime: "16:00",
    endTime: "17:00",
    timeZone: "America/New_York",
    startUtc: "",
    endUtc: "",
    modality: "online",
    classroomId: null,
    onlineMeetingUrl: "https://meet.example.com/renacer-room-1",
    status: "scheduled",
    deliveryStatus: "not_started",
    contentCovered: "",
    recommendedPractice: "",
    teacherNotes: "PRIVATE_INTERNAL_NOTE",
    administrativeNotes: "PRIVATE_ADMIN_NOTE",
    createdAt: "",
    updatedAt: "",
  };

  // Active online session exposes meeting link, substitute flag, and strips private notes
  const active = sanitizeSessionForFamilyOrStudent(baseSession);
  assert.equal(active.isSubstituteCovered, true);
  assert.equal(active.sessionType, "makeup");
  assert.equal(active.timeZone, "America/New_York");
  assert.equal(active.onlineMeetingUrl, "https://meet.example.com/renacer-room-1");
  assert.equal("teacherNotes" in active, false);
  assert.equal("administrativeNotes" in active, false);

  // Cancelled session suppresses online meeting URL and preserves cancellationReason
  const cancelled = sanitizeSessionForFamilyOrStudent({
    ...baseSession,
    status: "cancelled",
    cancellationReason: "Studio holiday weather closure",
  });
  assert.equal(cancelled.onlineMeetingUrl, null);
  assert.equal(cancelled.cancellationReason, "Studio holiday weather closure");
});

test("Phase 15 — Zero-placeholder navigation audit & Firestore composite index integrity", () => {
  // 1. Every sidebar link across ALL 4 portals (admin, teacher, student, parent) must resolve to a real page.tsx
  for (const roleKey of ["admin", "teacher", "student", "parent"] as const) {
    const portal = ROLE_PORTALS[roleKey];
    for (const item of portal.navigation) {
      const rel = item.href.replace(/^\/+/, "");
      const pagePath = path.join(
        process.cwd(),
        "src",
        "app",
        "(platform)",
        ...rel.split("/"),
        "page.tsx"
      );
      assert.equal(
        fs.existsSync(pagePath),
        true,
        `Navigation item ${item.href} (${roleKey}) must resolve to a real page.tsx (missing ${pagePath})`
      );
    }
  }

  // 2. Parent overview page must not render Phase 01 DashboardOverviewContent placeholder
  const parentPageSrc = fs.readFileSync(
    path.join(process.cwd(), "src", "app", "(platform)", "parent", "page.tsx"),
    "utf8"
  );
  assert.equal(parentPageSrc.includes("DashboardOverviewContent"), false);

  // 3. Firestore composite indexes JSON is valid, preserves Phase 03 indexes, and has zero duplicates
  const idxRaw = fs.readFileSync(
    path.join(process.cwd(), "firestore.indexes.json"),
    "utf8"
  );
  const parsed = JSON.parse(idxRaw) as {
    indexes: Array<{
      collectionGroup: string;
      queryScope: string;
      fields: Array<{ fieldPath: string; order: string }>;
    }>;
  };
  assert.ok(parsed.indexes.length >= 18);

  const signatures = new Set<string>();
  for (const idx of parsed.indexes) {
    assert.equal(idx.queryScope, "COLLECTION");
    const sig = `${idx.collectionGroup}:${idx.fields
      .map((f) => `${f.fieldPath}=${f.order}`)
      .join(",")}`;
    assert.equal(signatures.has(sig), false, `Duplicate composite index found: ${sig}`);
    signatures.add(sig);
  }
});
