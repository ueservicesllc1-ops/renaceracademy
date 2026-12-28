import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import { hasPermission } from "../src/lib/auth/permissions";
import { AUDIT_ACTIONS } from "../src/lib/db/models";
import {
  createClassGroupSchema,
  createScheduleSchema,
  recordAttendanceSchema,
  type ClassSessionStatus,
  type ScheduleDocument,
} from "../src/lib/db/operations-models";
import {
  buildDeterministicSessionId,
  detectScheduleConflict,
  generateRecurringSessionDates,
  localDateTimeToUtcIso,
} from "../src/lib/operations/scheduling";
import { calculateAttendanceSummary } from "../src/lib/operations/attendance-calc";

test("Class group and schedule schemas enforce core structural rules", () => {
  assert.equal(
    createClassGroupSchema.safeParse({
      code: "CLS-PIANO-01",
      name: "Piano Beginner Studio",
      programId: "piano",
      academicLevelId: "beginner",
      academicPeriodId: "2027-SPRING",
      teacherId: "tch-1",
      curriculumId: "cur-1",
      modality: "in_person",
      maxCapacity: 6,
    }).success,
    true
  );

  // In-person schedule requires a classroom
  assert.equal(
    createScheduleSchema.safeParse({
      classGroupId: "cls-1",
      dayOfWeek: 1,
      startTime: "16:00",
      endTime: "17:00",
      startDate: "2027-01-10",
      endDate: "2027-05-10",
      modality: "in_person",
      classroomId: null,
    }).success,
    false
  );

  // Online schedule does NOT require a physical classroom
  assert.equal(
    createScheduleSchema.safeParse({
      classGroupId: "cls-1",
      dayOfWeek: 1,
      startTime: "16:00",
      endTime: "17:00",
      startDate: "2027-01-10",
      endDate: "2027-05-10",
      modality: "online",
      classroomId: null,
    }).success,
    true
  );

  // End time must be after start time
  assert.equal(
    createScheduleSchema.safeParse({
      classGroupId: "cls-1",
      dayOfWeek: 1,
      startTime: "18:00",
      endTime: "17:00",
      startDate: "2027-01-10",
      endDate: "2027-05-10",
      modality: "online",
    }).success,
    false
  );
});

test("Schedule conflict detection catches teacher conflicts, classroom conflicts, and duplicates", () => {
  const existing: ScheduleDocument[] = [
    {
      id: "sched-1",
      classGroupId: "cls-piano",
      teacherId: "tch-1",
      programId: "piano",
      dayOfWeek: 2,
      startTime: "15:00",
      endTime: "16:00",
      timeZone: "America/New_York",
      startDate: "2027-01-01",
      endDate: "2027-06-01",
      modality: "in_person",
      classroomId: "room-a",
      onlineMeetingUrl: null,
      status: "active",
      createdAt: "",
      updatedAt: "",
    },
  ];

  // Same teacher overlapping time -> teacher_conflict
  const teacherConflict = detectScheduleConflict(
    {
      classGroupId: "cls-guitar",
      teacherId: "tch-1",
      dayOfWeek: 2,
      startTime: "15:30",
      endTime: "16:30",
      startDate: "2027-02-01",
      endDate: "2027-04-01",
      modality: "in_person",
      classroomId: "room-b",
    },
    existing
  );
  assert.equal(teacherConflict.hasConflict, true);
  assert.equal(teacherConflict.reason, "teacher_conflict");

  // Different teacher, same physical classroom overlapping -> classroom_conflict
  const roomConflict = detectScheduleConflict(
    {
      classGroupId: "cls-guitar",
      teacherId: "tch-2",
      dayOfWeek: 2,
      startTime: "15:00",
      endTime: "16:00",
      startDate: "2027-02-01",
      endDate: "2027-04-01",
      modality: "in_person",
      classroomId: "room-a",
    },
    existing
  );
  assert.equal(roomConflict.hasConflict, true);
  assert.equal(roomConflict.reason, "classroom_conflict");

  // Non-overlapping slot -> no conflict
  const okSlot = detectScheduleConflict(
    {
      classGroupId: "cls-guitar",
      teacherId: "tch-1",
      dayOfWeek: 2,
      startTime: "16:00",
      endTime: "17:00",
      startDate: "2027-02-01",
      endDate: "2027-04-01",
      modality: "in_person",
      classroomId: "room-a",
    },
    existing
  );
  assert.equal(okSlot.hasConflict, false);
});

test("Recurring session generation clamps dates strictly to schedule range and produces idempotent IDs", () => {
  // Mondays (dayOfWeek = 1) in January 2027: 2027-01-04, 2027-01-11, 2027-01-18, 2027-01-25
  const dates = generateRecurringSessionDates({
    dayOfWeek: 1,
    scheduleStartDate: "2027-01-10",
    scheduleEndDate: "2027-01-20",
    rangeStart: "2027-01-01",
    rangeEnd: "2027-01-31",
  });
  assert.deepEqual(dates, ["2027-01-11", "2027-01-18"]);

  // Deterministic ID guarantees idempotent repeated generation
  const idA = buildDeterministicSessionId("sched-1", "2027-01-11");
  const idB = buildDeterministicSessionId("sched-1", "2027-01-11");
  assert.equal(idA, "sched-1_2027-01-11");
  assert.equal(idA, idB);

  // Time-zone conversion (America/New_York winter = UTC-5 -> 16:00 local = 21:00 UTC)
  const utcIso = localDateTimeToUtcIso("2027-01-11", "16:00", "America/New_York");
  assert.equal(utcIso, "2027-01-11T21:00:00.000Z");
});

test("Attendance calculation excludes cancelled and rescheduled sessions from absences", () => {
  assert.equal(
    recordAttendanceSchema.safeParse({
      sessionId: "sess-1",
      entries: [{ studentId: "stu-1", status: "present" }],
    }).success,
    true
  );

  const statuses = new Map<string, ClassSessionStatus>([
    ["s1", "completed"],
    ["s2", "completed"],
    ["s3", "completed"],
    ["s4", "cancelled"],
    ["s5", "rescheduled"],
  ]);

  const summary = calculateAttendanceSummary(
    [
      { sessionId: "s1", status: "present" },
      { sessionId: "s2", status: "late" },
      { sessionId: "s3", status: "absent" },
      { sessionId: "s4", status: "absent" }, // cancelled -> excluded
      { sessionId: "s5", status: "absent" }, // rescheduled -> excluded
    ],
    statuses
  );

  assert.equal(summary.totalEligibleRecorded, 3);
  assert.equal(summary.present, 1);
  assert.equal(summary.late, 1);
  assert.equal(summary.absent, 1);
  assert.equal(summary.attendancePercentage, 67);
});

test("Phase 06 RBAC permissions, repository guards, audit logs, and security rules are enforced", () => {
  // Teacher cannot write classes or schedules, can read/write own sessions & attendance
  assert.equal(hasPermission("teacher", "classes:write"), false);
  assert.equal(hasPermission("teacher", "schedules:write"), false);
  assert.equal(hasPermission("teacher", "attendance:write"), true);

  // Student and Parent cannot write attendance or classes
  assert.equal(hasPermission("student", "attendance:read"), true);
  assert.equal(hasPermission("student", "attendance:write"), false);
  assert.equal(hasPermission("parent", "attendance:read"), true);
  assert.equal(hasPermission("parent", "attendance:write"), false);

  // Verify repository invariants exist
  const classRepo = fs.readFileSync(
    path.join(process.cwd(), "src/lib/db/repositories/classes.repository.ts"),
    "utf8"
  );
  assert.match(classRepo, /TEACHER_PROGRAM_MISMATCH/);
  assert.match(classRepo, /CLASS_CAPACITY_EXCEEDED/);
  assert.match(classRepo, /DUPLICATE_CLASS_ASSIGNMENT/);

  const attRepo = fs.readFileSync(
    path.join(process.cwd(), "src/lib/db/repositories/attendance.repository.ts"),
    "utf8"
  );
  assert.match(attRepo, /STUDENT_NOT_IN_CLASS/);
  assert.match(attRepo, /TEACHER_SESSION_FORBIDDEN/);

  // Audit actions & firestore rules
  for (const act of [
    "class.created",
    "class.student_assigned",
    "class.student_transferred",
    "schedule.created",
    "session.generated",
    "attendance.recorded",
    "attendance.corrected",
  ]) {
    assert.equal((AUDIT_ACTIONS as readonly string[]).includes(act), true);
  }

  const rules = fs.readFileSync(
    path.join(process.cwd(), "firestore.rules"),
    "utf8"
  );
  assert.match(rules, /match \/classGroups\/\{classId\}/);
  assert.match(rules, /match \/attendance\/\{attendanceId\}/);
  assert.match(rules, /isParentLinkedToStudent/);
});
