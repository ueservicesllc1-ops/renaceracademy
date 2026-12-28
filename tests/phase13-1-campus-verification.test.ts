import assert from "node:assert/strict";
import test from "node:test";
import {
  BACKING_DRIFT_TOLERANCE_SECONDS,
  applyPitchPreservationToElement,
  computeBackingTrackDrift,
  createCleanPlayerResetState,
  describeMediaPlaybackError,
  detectPitchPreservationSupport,
  evaluateABLoopTick,
  shouldResyncBackingTrack,
} from "../src/lib/lms/music-player-sync";
import {
  clampMusicPlaybackSpeed,
  validateABLoopPoints,
} from "../src/lib/lms/campus-engine";
import {
  createSubmissionSchema,
  evaluateSubmissionSchema,
} from "../src/lib/db/assessment-models";
import {
  calculateRubricScore,
  sanitizeResultForStudentOrParent,
} from "../src/lib/assessments/grading-engine";
import { hasPermission } from "../src/lib/auth/permissions";

test("Phase 13.1 — Pitch preservation detection & cross-browser element configuration", () => {
  const modernEl: {
    preservesPitch?: boolean;
    webkitPreservesPitch?: boolean;
    mozPreservesPitch?: boolean;
  } = { preservesPitch: false };

  const cap = applyPitchPreservationToElement(modernEl, true);
  assert.equal(cap.supported, true);
  assert.equal(cap.property, "preservesPitch");
  assert.equal(modernEl.preservesPitch, true);
  assert.equal(modernEl.webkitPreservesPitch, true);
  assert.equal(modernEl.mozPreservesPitch, true);

  // WebKit-only element detection
  const webkitEl = { webkitPreservesPitch: false };
  assert.equal(detectPitchPreservationSupport(webkitEl).property, "webkitPreservesPitch");

  // Legacy unsupported element gracefully reports supported=false
  const legacyEl = {};
  assert.equal(detectPitchPreservationSupport(legacyEl).supported, false);

  // Playback speed clamping 0.5x – 2.0x
  assert.equal(clampMusicPlaybackSpeed(0.1), 0.5);
  assert.equal(clampMusicPlaybackSpeed(1.5), 1.5);
  assert.equal(clampMusicPlaybackSpeed(4.0), 2.0);
});

test("Phase 13.1 — A-B loop endpoint precision & backing-track drift synchronization", () => {
  // Valid A-B loop triggers jump back to A when currentTime >= B
  assert.equal(validateABLoopPoints(12.5, 28.0, 180).valid, true);
  const beforeB = evaluateABLoopTick({
    currentTime: 27.5,
    pointA: 12.5,
    pointB: 28.0,
    loopActive: true,
  });
  assert.equal(beforeB.shouldLoop, false);

  const atB = evaluateABLoopTick({
    currentTime: 28.05,
    pointA: 12.5,
    pointB: 28.0,
    loopActive: true,
  });
  assert.equal(atB.shouldLoop, true);
  assert.equal(atB.targetTime, 12.5);

  // Backing-track drift detection & realignment
  assert.equal(computeBackingTrackDrift(10.0, 10.05) < BACKING_DRIFT_TOLERANCE_SECONDS, true);
  const inSync = shouldResyncBackingTrack({
    leadTimeSeconds: 10.0,
    backingTimeSeconds: 10.05,
    backingDurationSeconds: 120,
  });
  assert.equal(inSync.shouldResync, false);

  const drifted = shouldResyncBackingTrack({
    leadTimeSeconds: 45.0,
    backingTimeSeconds: 44.6,
    backingDurationSeconds: 120,
  });
  assert.equal(drifted.shouldResync, true);
  assert.equal(drifted.targetTime, 45.0);

  // Clamps backing seek target to backing track duration if shorter than lead
  const clamped = shouldResyncBackingTrack({
    leadTimeSeconds: 150,
    backingTimeSeconds: 10,
    backingDurationSeconds: 120,
  });
  assert.equal(clamped.targetTime, 120);
});

test("Phase 13.1 — Media switching clean reset & playback/codec error classification", () => {
  const clean = createCleanPlayerResetState();
  assert.equal(clean.currentTime, 0);
  assert.equal(clean.pointA, null);
  assert.equal(clean.pointB, null);
  assert.equal(clean.loopActive, false);
  assert.equal(clean.playbackError, null);
  assert.equal(clean.backingError, null);

  assert.ok(describeMediaPlaybackError(2).toLowerCase().includes("network"));
  assert.ok(describeMediaPlaybackError(3).toLowerCase().includes("decoded"));
  assert.ok(describeMediaPlaybackError(4).toLowerCase().includes("not supported"));
});

test("Phase 13.1 — Practical music submission B2 media schema, rubric grading, feedback privacy & RBAC", () => {
  // Practical audio recording with verified mediaAssetId validates cleanly
  const validSub = createSubmissionSchema.safeParse({
    submissionType: "audio_reference",
    writtenResponse: "Take 2 at 84 BPM with metronome",
    mediaAssetId: "asset_abc123",
    fileName: "etude-take2.mp3",
  });
  assert.equal(validSub.success, true);

  // Teacher evaluation with rubric, feedback, and return_for_revision validates
  const validEval = evaluateSubmissionSchema.safeParse({
    studentId: "stu_1",
    action: "publish",
    rubricScores: [
      {
        criterionId: "crit_1",
        pointsAwarded: 45,
        performanceLevel: "proficient",
        comment: "Clean articulation",
      },
      {
        criterionId: "crit_2",
        pointsAwarded: 42,
        performanceLevel: "proficient",
        comment: "Steady tempo",
      },
    ],
    publicFeedback: "Great rhythmic progress on the bridge.",
    privateTeacherNotes: "Watch left-hand wrist tension next week.",
  });
  assert.equal(validEval.success, true);

  const rubricCalc = calculateRubricScore(
    [
      {
        id: "crit_1",
        name: "Technique",
        description: "",
        maxPoints: 50,
        weight: 50,
        performanceLevels: {
          beginning: "",
          developing: "",
          competent: "",
          proficient: "",
          excellent: "",
        },
        evaluationGuidance: "",
      },
      {
        id: "crit_2",
        name: "Rhythm",
        description: "",
        maxPoints: 50,
        weight: 50,
        performanceLevels: {
          beginning: "",
          developing: "",
          competent: "",
          proficient: "",
          excellent: "",
        },
        evaluationGuidance: "",
      },
    ],
    [
      { criterionId: "crit_1", pointsAwarded: 45, performanceLevel: "proficient", comment: "" },
      { criterionId: "crit_2", pointsAwarded: 42, performanceLevel: "proficient", comment: "" },
    ],
    100,
    1
  );
  assert.equal(rubricCalc.percentageScore, 87);

  // Published result sanitization strictly strips privateTeacherNotes
  const sanitized = sanitizeResultForStudentOrParent({
    id: "a1_s1",
    assessmentId: "a1",
    studentId: "s1",
    programId: "piano",
    academicLevelId: "beginner",
    curriculumVersionId: null,
    subjectId: "sub1",
    classGroupId: "c1",
    teacherId: "t1",
    rawScore: 87,
    maxScore: 100,
    percentageScore: 87,
    performanceLabel: "Very Good",
    passed: true,
    rubricScores: [],
    publicFeedback: "Great rhythmic progress on the bridge.",
    privateTeacherNotes: "INTERNAL ONLY",
    status: "published",
    evaluatedAt: "",
    publishedAt: "",
    publishedByUid: "t1",
    updatedAt: "",
  });
  assert.ok(sanitized);
  assert.equal("privateTeacherNotes" in sanitized, false);
  assert.equal(sanitized.publicFeedback, "Great rhythmic progress on the bridge.");

  // RBAC: students cannot evaluate or publish grades; teachers can evaluate & publish
  assert.equal(hasPermission("student", "assessments:evaluate"), false);
  assert.equal(hasPermission("student", "grades:publish"), false);
  assert.equal(hasPermission("parent", "assessments:evaluate"), false);
  assert.equal(hasPermission("teacher", "assessments:evaluate"), true);
  assert.equal(hasPermission("teacher", "grades:publish"), true);
});
