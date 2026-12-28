import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  createCourseAccessRequestSchema,
  createCourseLessonSchema,
  createCourseModuleSchema,
  createCourseSchema,
  updateLessonProgressSchema,
  type CourseLessonDocument,
  type CourseModuleDocument,
  type StudentLessonProgressDocument,
} from "../src/lib/db/lms-models";
import {
  calculateCourseCompletion,
  canUserAccessCourse,
  sortModulesAndLessons,
} from "../src/lib/lms/lms-engine";
import { hasPermission } from "../src/lib/auth/permissions";
import { AUDIT_ACTIONS } from "../src/lib/db/models";

test("Digital course, module, lesson, and access request schemas validate cleanly", () => {
  const validCourse = createCourseSchema.safeParse({
    code: "PIA-BEG-101",
    titleEs: "Piano Principiante I",
    titleEn: "Beginner Piano I",
    programId: "piano",
    academicLevelId: "beginner",
    accessPolicy: "program_enrolled",
  });
  assert.equal(validCourse.success, true);

  const badCode = createCourseSchema.safeParse({
    code: "invalid lowercase",
    titleEs: "Test",
    titleEn: "Test",
    programId: "piano",
    academicLevelId: "beginner",
  });
  assert.equal(badCode.success, false);

  assert.equal(
    createCourseModuleSchema.safeParse({
      title: "Module 1",
      order: 1,
      status: "published",
    }).success,
    true
  );

  assert.equal(
    createCourseLessonSchema.safeParse({
      moduleId: "mod-1",
      academicLessonId: "acad-lesson-1",
      linkedAssessmentId: "assmt-1",
      title: "Scale Mechanics",
      lessonType: "video",
      order: 1,
      requiredForCompletion: true,
    }).success,
    true
  );

  assert.equal(
    updateLessonProgressSchema.safeParse({
      action: "save_playback",
      playbackPositionSeconds: 145,
    }).success,
    true
  );

  assert.equal(
    createCourseAccessRequestSchema.safeParse({
      courseId: "course-1",
      reason: "Enrolled in Beginner Piano and requesting online lab access.",
    }).success,
    true
  );
});

test("Course access policies enforce publication, enrollment, class, teacher, and parent boundaries", () => {
  const publishedProgramCourse = {
    id: "c1",
    programId: "piano",
    instructorId: "teacher-1",
    accessPolicy: "program_enrolled" as const,
    allowedClassGroupIds: ["cls-1"],
    status: "published" as const,
  };

  // Draft course blocked for student, allowed for admin
  assert.equal(
    canUserAccessCourse({
      user: { uid: "stu-1", role: "student", accountStatus: "active" },
      course: { ...publishedProgramCourse, status: "draft" },
      enrolledProgramIds: ["piano"],
    }).allowed,
    false
  );
  assert.equal(
    canUserAccessCourse({
      user: { uid: "adm-1", role: "academic_director", accountStatus: "active" },
      course: { ...publishedProgramCourse, status: "draft" },
    }).allowed,
    true
  );

  // Enrolled student allowed; non-enrolled student denied
  assert.equal(
    canUserAccessCourse({
      user: { uid: "stu-1", role: "student", accountStatus: "active" },
      course: publishedProgramCourse,
      enrolledProgramIds: ["piano"],
    }).allowed,
    true
  );
  assert.equal(
    canUserAccessCourse({
      user: { uid: "stu-2", role: "student", accountStatus: "active" },
      course: publishedProgramCourse,
      enrolledProgramIds: ["guitar"],
    }).allowed,
    false
  );

  // Class-assigned policy checks classGroupIds
  assert.equal(
    canUserAccessCourse({
      user: { uid: "stu-1", role: "student", accountStatus: "active" },
      course: { ...publishedProgramCourse, accessPolicy: "class_assigned" },
      assignedClassGroupIds: ["cls-1"],
    }).allowed,
    true
  );

  // Parent does NOT receive automatic access to private course materials
  assert.equal(
    canUserAccessCourse({
      user: { uid: "par-1", role: "parent", accountStatus: "active" },
      course: publishedProgramCourse,
    }).allowed,
    false
  );

  // Unassigned teacher denied; course instructor allowed
  assert.equal(
    canUserAccessCourse({
      user: { uid: "teacher-2", role: "teacher", accountStatus: "active" },
      course: publishedProgramCourse,
      teacherAssignedProgramIds: ["guitar"],
    }).allowed,
    false
  );
  assert.equal(
    canUserAccessCourse({
      user: { uid: "teacher-1", role: "teacher", accountStatus: "active" },
      course: publishedProgramCourse,
    }).allowed,
    true
  );
});

test("Course completion counts only required published lessons, ignores mere opens, and prevents duplicates", () => {
  const lessons: CourseLessonDocument[] = [
    {
      id: "l1",
      courseId: "c1",
      moduleId: "m1",
      academicLessonId: null,
      title: "Lesson 1 (Required)",
      description: "",
      lessonType: "video",
      videoStorageKey: null,
      audioStorageKey: null,
      pdfResourceId: null,
      resourceIds: [],
      linkedAssessmentId: null,
      textContent: "",
      practicalExercises: [],
      learningObjectives: [],
      estimatedDurationMinutes: 20,
      requiredForCompletion: true,
      order: 1,
      status: "published",
      createdAt: "",
      updatedAt: "",
    },
    {
      id: "l2",
      courseId: "c1",
      moduleId: "m1",
      academicLessonId: null,
      title: "Lesson 2 (Required)",
      description: "",
      lessonType: "video",
      videoStorageKey: null,
      audioStorageKey: null,
      pdfResourceId: null,
      resourceIds: [],
      linkedAssessmentId: null,
      textContent: "",
      practicalExercises: [],
      learningObjectives: [],
      estimatedDurationMinutes: 25,
      requiredForCompletion: true,
      order: 2,
      status: "published",
      createdAt: "",
      updatedAt: "",
    },
    {
      id: "l3",
      courseId: "c1",
      moduleId: "m1",
      academicLessonId: null,
      title: "Lesson 3 (Optional Bonus)",
      description: "",
      lessonType: "audio",
      videoStorageKey: null,
      audioStorageKey: null,
      pdfResourceId: null,
      resourceIds: [],
      linkedAssessmentId: null,
      textContent: "",
      practicalExercises: [],
      learningObjectives: [],
      estimatedDurationMinutes: 10,
      requiredForCompletion: false,
      order: 3,
      status: "published",
      createdAt: "",
      updatedAt: "",
    },
  ];

  // Duplicate completed entries for l1 + opened-only entry for l2
  const progress: StudentLessonProgressDocument[] = [
    {
      id: "c1_l1_s1",
      courseId: "c1",
      moduleId: "m1",
      lessonId: "l1",
      studentId: "s1",
      openedAt: "2026-05-01T10:00:00Z",
      completed: true,
      completedAt: "2026-05-01T10:20:00Z",
      completionMethod: "student_confirm",
      playbackPositionSeconds: 1200,
      lastActivityAt: "2026-05-01T10:20:00Z",
      updatedAt: "2026-05-01T10:20:00Z",
    },
    {
      id: "c1_l1_s1_dup",
      courseId: "c1",
      moduleId: "m1",
      lessonId: "l1",
      studentId: "s1",
      openedAt: "2026-05-01T10:00:00Z",
      completed: true,
      completedAt: "2026-05-01T10:20:00Z",
      completionMethod: "student_confirm",
      playbackPositionSeconds: 1200,
      lastActivityAt: "2026-05-01T10:20:00Z",
      updatedAt: "2026-05-01T10:20:00Z",
    },
    {
      id: "c1_l2_s1",
      courseId: "c1",
      moduleId: "m1",
      lessonId: "l2",
      studentId: "s1",
      openedAt: "2026-05-02T10:00:00Z",
      completed: false,
      completedAt: null,
      completionMethod: null,
      playbackPositionSeconds: 300,
      lastActivityAt: "2026-05-02T10:05:00Z",
      updatedAt: "2026-05-02T10:05:00Z",
    },
  ];

  const partial = calculateCourseCompletion(lessons, progress);
  assert.equal(partial.totalRequired, 2);
  assert.equal(partial.completedRequired, 1);
  assert.equal(partial.percentage, 50);
  assert.equal(partial.isCompleted, false);
  assert.equal(partial.nextRecommendedLessonId, "l2");

  // Completing l2 completes the course even though optional l3 is untouched
  const full = calculateCourseCompletion(lessons, [
    ...progress.slice(0, 1),
    { ...progress[2], completed: true, completedAt: "2026-05-02T10:30:00Z" },
  ]);
  assert.equal(full.percentage, 100);
  assert.equal(full.isCompleted, true);
});

test("Module and lesson ordering sorts deterministically by ascending order", () => {
  const modules: CourseModuleDocument[] = [
    { id: "m2", courseId: "c1", title: "Second", description: "", order: 2, learningObjectives: [], estimatedDurationMinutes: 30, status: "published", createdAt: "", updatedAt: "" },
    { id: "m1", courseId: "c1", title: "First", description: "", order: 1, learningObjectives: [], estimatedDurationMinutes: 30, status: "published", createdAt: "", updatedAt: "" },
  ];
  const sorted = sortModulesAndLessons(modules, []);
  assert.equal(sorted[0].module.id, "m1");
  assert.equal(sorted[1].module.id, "m2");
});

test("Phase 08 RBAC permissions, audit actions, and Firestore security rules enforce LMS boundaries", () => {
  assert.equal(hasPermission("academic_director", "courses:publish"), true);
  assert.equal(hasPermission("academic_coordinator", "courses:publish"), false);
  assert.equal(hasPermission("student", "course_progress:write"), true);
  assert.equal(hasPermission("parent", "courses:read"), false);
  assert.equal(hasPermission("teacher", "courses:write"), false);

  assert.ok(AUDIT_ACTIONS.includes("course.created"));
  assert.ok(AUDIT_ACTIONS.includes("course.published"));
  assert.ok(AUDIT_ACTIONS.includes("course.lesson_completed"));

  const rules = fs.readFileSync(path.join(process.cwd(), "firestore.rules"), "utf-8");
  assert.ok(rules.includes("match /courseModules/{moduleId}"));
  assert.ok(rules.includes("match /courseLessons/{lessonId}"));
  assert.ok(rules.includes("match /studentCourseProgress/{progressId}"));
  assert.ok(rules.includes("match /studentLessonProgress/{progressId}"));
});
