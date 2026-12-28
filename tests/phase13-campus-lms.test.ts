import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import {
  canStudentAttemptQuiz,
  clampMusicPlaybackSpeed,
  evaluateProgressiveLessonAccess,
  gradeQuizAttempt,
  sanitizeQuizForStudent,
  validateABLoopPoints,
  validateCampusMediaPolicy,
} from "../src/lib/lms/campus-engine";
import { buildCampusMediaStorageKey } from "../src/lib/storage/b2-storage";
import { hasPermission } from "../src/lib/auth/permissions";
import { AUDIT_ACTIONS } from "../src/lib/db/models";
import type { CourseQuizDocument } from "../src/lib/db/campus-models";
import type {
  CourseLessonDocument,
  CourseModuleDocument,
} from "../src/lib/db/lms-models";

test("Phase 13 — Campus B2 media policy, scope-aware size caps & safe storage keys", () => {
  // Valid sheet music PDF, backing track MP3, lesson video MP4, MIDI
  assert.equal(
    validateCampusMediaPolicy({
      scope: "resource_library",
      fileName: "chopin-etude.pdf",
      mimeType: "application/pdf",
      fileSizeBytes: 5 * 1024 * 1024,
    }).valid,
    true
  );
  assert.equal(
    validateCampusMediaPolicy({
      scope: "backing_track",
      fileName: "jazz-ii-v-i.mp3",
      mimeType: "audio/mpeg",
      fileSizeBytes: 40 * 1024 * 1024,
    }).valid,
    true
  );
  // Student assignment recording capped at 25MB (30MB rejected)
  assert.equal(
    validateCampusMediaPolicy({
      scope: "assignment_submission",
      fileName: "piano-recital.mp4",
      mimeType: "video/mp4",
      fileSizeBytes: 30 * 1024 * 1024,
    }).valid,
    false
  );
  // Path traversal rejected
  assert.equal(
    validateCampusMediaPolicy({
      scope: "course_lesson",
      fileName: "../../evil.pdf",
      mimeType: "application/pdf",
      fileSizeBytes: 1024,
    }).valid,
    false
  );

  // Unique non-overwriting storage keys
  const k1 = buildCampusMediaStorageKey({
    scope: "backing_track",
    ownerId: "course_1",
    assetId: "asset_1",
    safeFileName: "track.mp3",
  });
  const k2 = buildCampusMediaStorageKey({
    scope: "backing_track",
    ownerId: "course_1",
    assetId: "asset_2",
    safeFileName: "track.mp3",
  });
  assert.notEqual(k1, k2);
  assert.equal(k1.startsWith("campus/backing_track/course_1/asset_1/"), true);
});

test("Phase 13 — Specialized Music Player speed clamping (0.5x–2.0x) and A-B loop validation", () => {
  assert.equal(clampMusicPlaybackSpeed(0.25), 0.5);
  assert.equal(clampMusicPlaybackSpeed(1.25), 1.25);
  assert.equal(clampMusicPlaybackSpeed(3.5), 2.0);

  assert.equal(validateABLoopPoints(10, 25, 120).valid, true);
  assert.equal(validateABLoopPoints(30, 20, 120).valid, false);
  assert.equal(validateABLoopPoints(null, 20, 120).valid, false);
  assert.equal(validateABLoopPoints(10, 150, 120).valid, false);
});

test("Phase 13 — Quiz answer-key sanitization, auto-grading, manual-grading flag & attempt limits", () => {
  const quiz: CourseQuizDocument = {
    id: "quiz_1",
    courseId: "course_1",
    moduleId: "mod_1",
    lessonId: "les_1",
    programId: "piano",
    academicLevelId: "beginner",
    title: "Interval Ear Training Quiz",
    description: "Identify major and minor thirds.",
    quizType: "ear_training",
    questions: [
      {
        id: "q1",
        prompt: "Identify this interval.",
        questionType: "multiple_choice",
        mediaAssetId: "audio_1",
        options: ["Minor 3rd", "Major 3rd", "Perfect 5th"],
        correctOptionIndex: 1,
        points: 50,
        explanation: "Four semitones form a Major 3rd.",
      },
      {
        id: "q2",
        prompt: "A major triad consists of root, major 3rd, and perfect 5th.",
        questionType: "true_false",
        mediaAssetId: null,
        options: ["True", "False"],
        correctOptionIndex: 0,
        points: 50,
        explanation: "Standard major triad construction.",
      },
    ],
    totalPoints: 100,
    passingPercentage: 70,
    maxAttempts: 2,
    timeLimitMinutes: 15,
    status: "published",
    createdByUid: "teacher_1",
    createdAt: "",
    updatedAt: "",
  };

  // Answer keys strictly stripped for students
  const sanitized = sanitizeQuizForStudent(quiz);
  assert.equal("correctOptionIndex" in sanitized.questions[0], false);
  assert.equal("explanation" in sanitized.questions[0], false);

  // Auto-grading objective questions
  const passGrade = gradeQuizAttempt({
    quiz,
    answers: [
      { questionId: "q1", selectedOptionIndex: 1, textAnswer: "" },
      { questionId: "q2", selectedOptionIndex: 0, textAnswer: "" },
    ],
  });
  assert.equal(passGrade.percentageScore, 100);
  assert.equal(passGrade.passed, true);
  assert.equal(passGrade.status, "graded");

  // Short-answer question flags manual grading
  const mixedQuiz = {
    ...quiz,
    questions: [
      ...quiz.questions,
      {
        id: "q3",
        prompt: "Describe phrasing in bar 4.",
        questionType: "short_answer" as const,
        mediaAssetId: null,
        options: [],
        correctOptionIndex: null,
        points: 20,
        explanation: "",
      },
    ],
  };
  const pendingManual = gradeQuizAttempt({
    quiz: mixedQuiz,
    answers: [
      { questionId: "q1", selectedOptionIndex: 1, textAnswer: "" },
      { questionId: "q2", selectedOptionIndex: 0, textAnswer: "" },
      { questionId: "q3", selectedOptionIndex: null, textAnswer: "Legato crescendo" },
    ],
  });
  assert.equal(pendingManual.requiresManualGrading, true);
  assert.equal(pendingManual.status, "submitted");

  // Attempt limits enforced
  assert.equal(canStudentAttemptQuiz({ quiz, previousAttemptsCount: 1 }).allowed, true);
  assert.equal(canStudentAttemptQuiz({ quiz, previousAttemptsCount: 2 }).allowed, false);
});

test("Phase 13 — Progressive learning prerequisites, sequential unlocking, RBAC & Firestore rules", () => {
  const modules: CourseModuleDocument[] = [
    {
      id: "m1",
      courseId: "c1",
      title: "Module 1",
      description: "",
      order: 1,
      learningObjectives: [],
      estimatedDurationMinutes: 60,
      status: "published",
      createdAt: "",
      updatedAt: "",
    },
  ];
  const baseLesson: CourseLessonDocument = {
    id: "l1",
    courseId: "c1",
    moduleId: "m1",
    academicLessonId: null,
    title: "Lesson 1",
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
  };
  const l2: CourseLessonDocument = {
    ...baseLesson,
    id: "l2",
    title: "Lesson 2",
    order: 2,
    prerequisiteLessonIds: ["l1"],
  };

  // Lesson 2 locked until Lesson 1 completed
  const locked = evaluateProgressiveLessonAccess({
    unlockMode: "sequential",
    modules,
    lessons: [baseLesson, l2],
    targetLessonId: "l2",
    completedLessonIds: new Set<string>(),
  });
  assert.equal(locked.unlocked, false);
  assert.deepEqual(locked.missingPrerequisiteIds, ["l1"]);

  // Lesson 2 unlocks once Lesson 1 is completed
  const unlocked = evaluateProgressiveLessonAccess({
    unlockMode: "sequential",
    modules,
    lessons: [baseLesson, l2],
    targetLessonId: "l2",
    completedLessonIds: new Set<string>(["l1"]),
  });
  assert.equal(unlocked.unlocked, true);

  // RBAC, Audit Actions & Firestore Rules
  assert.equal(hasPermission("student", "quizzes:attempt"), true);
  assert.equal(hasPermission("student", "quizzes:write"), false);
  assert.equal(hasPermission("teacher", "quizzes:write"), true);
  assert.equal(hasPermission("student", "library:read"), true);
  assert.equal(AUDIT_ACTIONS.includes("campus.media_uploaded"), true);
  assert.equal(AUDIT_ACTIONS.includes("campus.quiz_graded"), true);

  const rules = fs.readFileSync(path.join(process.cwd(), "firestore.rules"), "utf8");
  for (const col of ["mediaAssets", "courseUnits", "courseQuizzes", "quizAttempts"]) {
    assert.equal(rules.includes(`match /${col}/`), true, `Expected Firestore rule for ${col}`);
  }
});
