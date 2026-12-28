import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import {
  DEFAULT_ACADEMIC_POLICY,
  computeOperationalReports,
  detectSessionSubstituteConflict,
  detectStudentScheduleOverlap,
  evaluateMakeupEligibility,
  expandBlockedCalendarDates,
  generateRecurringSessionDatesExcludingBlackouts,
  isTeacherAvailableForSlot,
  validateClassCapacityAgainstPolicy,
  validateClassDurationAgainstPolicy,
  validateRescheduleDeadline,
} from "../src/lib/operations/academic-operations-engine";
import {
  recordSessionExecutionSchema,
  updateAcademicPolicySchema,
} from "../src/lib/db/academic-operations-models";
import { hasPermission } from "../src/lib/auth/permissions";
import { AUDIT_ACTIONS } from "../src/lib/db/models";
import type { ScheduleDocument, ClassSessionDocument } from "../src/lib/db/operations-models";

test("Phase 12 — Academic policies validate class duration, hard capacity cap, and reschedule deadlines", () => {
  // Duration check
  assert.equal(
    validateClassDurationAgainstPolicy("15:00", "16:00", DEFAULT_ACADEMIC_POLICY).valid,
    true
  );
  assert.equal(
    validateClassDurationAgainstPolicy("15:00", "15:20", DEFAULT_ACADEMIC_POLICY).valid,
    false
  );

  // Capacity check
  assert.equal(
    validateClassCapacityAgainstPolicy(12, DEFAULT_ACADEMIC_POLICY).valid,
    true
  );
  assert.equal(
    validateClassCapacityAgainstPolicy(30, DEFAULT_ACADEMIC_POLICY).valid,
    false
  );

  // Reschedule / cancellation deadline check
  const allowedResched = validateRescheduleDeadline({
    sessionStartUtc: "2027-02-10T18:00:00.000Z",
    nowUtc: "2027-02-08T12:00:00.000Z",
    requiredHours: 24,
  });
  assert.equal(allowedResched.allowed, true);

  const lateResched = validateRescheduleDeadline({
    sessionStartUtc: "2027-02-10T18:00:00.000Z",
    nowUtc: "2027-02-10T10:00:00.000Z",
    requiredHours: 24,
  });
  assert.equal(lateResched.allowed, false);

  // Policy schema rejects defaultMax > hardMax
  const badPolicy = updateAcademicPolicySchema.safeParse({
    ...DEFAULT_ACADEMIC_POLICY,
    defaultMaxStudentsPerClass: 30,
    hardMaxStudentsPerClass: 20,
  });
  assert.equal(badPolicy.success, false);
});

test("Phase 12 — Scheduling integrity excludes blackout dates, checks teacher availability, student overlaps, and substitute conflicts", () => {
  // 1. Institutional holiday / blackout date exclusion
  const blocked = expandBlockedCalendarDates([
    {
      id: "hol_1",
      title: "Spring Break",
      description: "",
      eventType: "holiday",
      startDate: "2027-03-15",
      endDate: "2027-03-21",
      blocksRegularClasses: true,
      academicPeriodId: "2027-spring",
      status: "active",
      createdByUid: "admin_1",
      createdAt: "",
      updatedAt: "",
    },
  ]);
  assert.equal(blocked.has("2027-03-17"), true);

  const gen = generateRecurringSessionDatesExcludingBlackouts({
    schedule: {
      dayOfWeek: 3, // Wednesday
      startDate: "2027-03-01",
      endDate: "2027-03-31",
    },
    rangeStart: "2027-03-01",
    rangeEnd: "2027-03-31",
    blockedDates: blocked,
  });
  assert.equal(gen.skippedBlackoutDates.includes("2027-03-17"), true);
  assert.equal(gen.generatedDates.includes("2027-03-17"), false);
  assert.equal(gen.generatedDates.includes("2027-03-10"), true);
  assert.equal(gen.generatedDates.includes("2027-03-24"), true);

  // 2. Teacher weekly availability & blocked dates
  const avail = {
    id: "teacher_1",
    teacherId: "teacher_1",
    timeZone: "America/New_York",
    weeklySlots: [{ dayOfWeek: 1 as const, startTime: "14:00", endTime: "19:00" }],
    blockedDates: [{ date: "2027-03-08", reason: "Recital travel" }],
    updatedByUid: "teacher_1",
    updatedAt: "",
  };
  assert.equal(
    isTeacherAvailableForSlot({
      availability: avail,
      dayOfWeek: 1,
      startTime: "15:00",
      endTime: "16:00",
      dateIso: "2027-03-01",
    }).available,
    true
  );
  assert.equal(
    isTeacherAvailableForSlot({
      availability: avail,
      dayOfWeek: 1,
      startTime: "15:00",
      endTime: "16:00",
      dateIso: "2027-03-08",
    }).available,
    false
  );
  assert.equal(
    isTeacherAvailableForSlot({
      availability: avail,
      dayOfWeek: 1,
      startTime: "10:00",
      endTime: "11:00",
    }).available,
    false
  );

  // 3. Student schedule overlap detection
  const baseSched: ScheduleDocument = {
    id: "sched_1",
    classGroupId: "cls_piano",
    teacherId: "t1",
    programId: "piano",
    dayOfWeek: 2,
    startTime: "16:00",
    endTime: "17:00",
    timeZone: "America/New_York",
    startDate: "2027-01-10",
    endDate: "2027-05-30",
    modality: "in_person",
    classroomId: "room_1",
    onlineMeetingUrl: null,
    status: "active",
    createdAt: "",
    updatedAt: "",
  };
  const overlap = detectStudentScheduleOverlap(
    [{ ...baseSched, id: "sched_2", classGroupId: "cls_guitar", startTime: "16:30", endTime: "17:30" }],
    [baseSched]
  );
  assert.equal(overlap.hasOverlap, true);
  assert.equal(overlap.conflictingClassGroupId, "cls_piano");

  // 4. Substitute teacher double-booking prevention
  const targetSession = {
    id: "sess_1",
    scheduledDate: "2027-03-10",
    startTime: "16:00",
    endTime: "17:00",
    teacherId: "t_primary",
  };
  const conflictingSession: ClassSessionDocument = {
    id: "sess_2",
    classGroupId: "cls_other",
    scheduleId: "sched_x",
    teacherId: "t_sub",
    programId: "guitar",
    curriculumId: "curr_1",
    lessonId: null,
    scheduledDate: "2027-03-10",
    startTime: "16:30",
    endTime: "17:30",
    timeZone: "America/New_York",
    startUtc: "",
    endUtc: "",
    modality: "in_person",
    classroomId: "room_2",
    onlineMeetingUrl: null,
    status: "scheduled",
    deliveryStatus: "not_started",
    contentCovered: "",
    recommendedPractice: "",
    teacherNotes: "",
    administrativeNotes: "",
    createdAt: "",
    updatedAt: "",
  };
  const subCheck = detectSessionSubstituteConflict({
    targetSession,
    substituteTeacherId: "t_sub",
    otherSessionsOnDate: [conflictingSession],
  });
  assert.equal(subCheck.hasConflict, true);
});

test("Phase 12 — Class execution validation & makeup eligibility enforcement", () => {
  // Cancelled session requires cancellationReason (min 5 chars)
  assert.equal(
    recordSessionExecutionSchema.safeParse({
      outcome: "cancelled",
      cancellationReason: "",
    }).success,
    false
  );
  assert.equal(
    recordSessionExecutionSchema.safeParse({
      outcome: "completed",
      contentCovered: "Major scales and arpeggios",
      assignedHomework: "Practice C major 15 min daily",
      studentObservations: { stu_1: "Strong rhythmic consistency" },
    }).success,
    true
  );

  // Makeup eligibility: excused absence allowed, unexcused rejected, limit enforced
  assert.equal(
    evaluateMakeupEligibility({
      attendanceStatus: "excused",
      sessionStatus: "completed",
      existingMakeupsCountInPeriod: 0,
      sessionDate: "2027-03-01",
      nowIso: "2027-03-05T12:00:00.000Z",
      policy: DEFAULT_ACADEMIC_POLICY,
    }).eligible,
    true
  );
  assert.equal(
    evaluateMakeupEligibility({
      attendanceStatus: "absent",
      sessionStatus: "completed",
      existingMakeupsCountInPeriod: 0,
      sessionDate: "2027-03-01",
      nowIso: "2027-03-05T12:00:00.000Z",
      policy: DEFAULT_ACADEMIC_POLICY,
    }).eligible,
    false
  );
  assert.equal(
    evaluateMakeupEligibility({
      attendanceStatus: "excused",
      sessionStatus: "completed",
      existingMakeupsCountInPeriod: 2,
      sessionDate: "2027-03-01",
      nowIso: "2027-03-05T12:00:00.000Z",
      policy: DEFAULT_ACADEMIC_POLICY,
    }).eligible,
    false
  );
});

test("Phase 12 — Operational reporting, RBAC permissions, audit actions & Firestore rules", () => {
  const summary = computeOperationalReports({
    sessions: [
      {
        id: "s1",
        classGroupId: "c1",
        scheduleId: "sc1",
        teacherId: "t1",
        programId: "piano",
        curriculumId: "cur1",
        lessonId: null,
        scheduledDate: "2027-03-01",
        startTime: "15:00",
        endTime: "16:00",
        timeZone: "America/New_York",
        startUtc: "",
        endUtc: "",
        modality: "in_person",
        classroomId: "r1",
        onlineMeetingUrl: null,
        status: "completed",
        deliveryStatus: "completed",
        contentCovered: "",
        recommendedPractice: "",
        teacherNotes: "",
        administrativeNotes: "",
        createdAt: "",
        updatedAt: "",
      },
      {
        id: "s2",
        classGroupId: "c1",
        scheduleId: "sc1",
        teacherId: "t1",
        substituteTeacherId: "t2",
        sessionType: "makeup",
        programId: "piano",
        curriculumId: "cur1",
        lessonId: null,
        scheduledDate: "2027-03-03",
        startTime: "15:00",
        endTime: "16:00",
        timeZone: "America/New_York",
        startUtc: "",
        endUtc: "",
        modality: "online",
        classroomId: null,
        onlineMeetingUrl: null,
        status: "completed",
        deliveryStatus: "completed",
        contentCovered: "",
        recommendedPractice: "",
        teacherNotes: "",
        administrativeNotes: "",
        createdAt: "",
        updatedAt: "",
      },
    ],
    attendance: [
      {
        id: "s1_stu1",
        sessionId: "s1",
        classGroupId: "c1",
        studentId: "stu1",
        programId: "piano",
        teacherId: "t1",
        scheduledDate: "2027-03-01",
        status: "present",
        recordedByUid: "t1",
        recordedAt: "",
        reason: "",
        administrativeNote: "",
        updatedAt: "",
      },
    ],
    makeupRequests: [],
    practiceLogs: [
      {
        id: "pl1",
        studentId: "stu1",
        classGroupId: "c1",
        sessionId: "s1",
        practiceDate: "2027-03-02",
        durationMinutes: 45,
        focusAreas: "Scales",
        studentNotes: "",
        teacherFeedback: "",
        feedbackByUid: null,
        feedbackAt: null,
        createdAt: "",
        updatedAt: "",
      },
    ],
    assignments: [],
  });

  assert.equal(summary.attendance.attendanceRatePercentage, 100);
  assert.equal(summary.attendance.sessionsMissingAttendance, 1); // s2 has no attendance
  assert.equal(summary.sessions.makeupSessions, 1);
  assert.equal(summary.sessions.substituteCoveredSessions, 1);
  assert.equal(summary.teacherActivity.length, 2);
  assert.equal(summary.studentParticipation.totalPracticeMinutes, 45);

  // RBAC checks
  assert.equal(hasPermission("academic_director", "academic_policies:manage"), true);
  assert.equal(hasPermission("academic_coordinator", "substitutes:manage"), true);
  assert.equal(hasPermission("student", "academic_policies:manage"), false);
  assert.equal(hasPermission("teacher", "calendar:manage"), false);
  assert.equal(hasPermission("student", "practice_logs:write"), true);

  // Audit actions & Firestore rules
  assert.equal(AUDIT_ACTIONS.includes("academic_policy.updated"), true);
  assert.equal(AUDIT_ACTIONS.includes("session.execution_recorded"), true);
  assert.equal(AUDIT_ACTIONS.includes("session.substitute_assigned"), true);

  const rules = fs.readFileSync(path.join(process.cwd(), "firestore.rules"), "utf8");
  for (const col of [
    "academicPolicies",
    "academicCalendarEvents",
    "teacherAvailability",
    "substituteAssignments",
    "classWaitlists",
    "makeupRequests",
    "practiceLogs",
  ]) {
    assert.equal(
      rules.includes(`match /${col}/`),
      true,
      `Expected Firestore rule for ${col}`
    );
  }
});
