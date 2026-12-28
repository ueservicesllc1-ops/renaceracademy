import type {
  CampusMediaScope,
  CourseQuizDocument,
  QuizAttemptAnswer,
  QuizQuestion,
} from "@/lib/db/campus-models";
import type {
  CourseLessonDocument,
  CourseModuleDocument,
} from "@/lib/db/lms-models";
import {
  hasPathTraversalRisk,
  sanitizeDocumentFileName,
} from "@/lib/admissions/lifecycle-engine";

const CAMPUS_ALLOWED_MIME_EXTENSIONS: Record<string, readonly string[]> = {
  "application/pdf": [".pdf"],
  "image/jpeg": [".jpg", ".jpeg"],
  "image/png": [".png"],
  "image/webp": [".webp"],
  "audio/mpeg": [".mp3"],
  "audio/wav": [".wav"],
  "audio/x-wav": [".wav"],
  "audio/mp4": [".m4a", ".mp4"],
  "audio/x-m4a": [".m4a"],
  "video/mp4": [".mp4"],
  "video/webm": [".webm"],
  "audio/midi": [".mid", ".midi"],
  "application/vnd.recordare.musicxml+xml": [".musicxml", ".xml"],
};

/**
 * Validates Campus LMS media uploads:
 * - Path traversal rejection
 * - Strict MIME + extension match
 * - Scope-aware size caps:
 *   - Course lessons & backing tracks (audio/video): up to 100 MB
 *   - Student practical assignment audio/video submissions: up to 25 MB
 *   - PDFs, sheet music & images: up to 15 MB
 */
export function validateCampusMediaPolicy(params: {
  scope: CampusMediaScope;
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
}): { valid: boolean; safeFileName: string; maxBytes: number; error?: string } {
  const normalizedMime = params.mimeType.trim().toLowerCase();
  const isAudioVideo =
    normalizedMime.startsWith("audio/") || normalizedMime.startsWith("video/");

  let maxBytes = 15 * 1024 * 1024; // 15 MB for PDF/sheet music/images
  if (isAudioVideo) {
    maxBytes =
      params.scope === "assignment_submission"
        ? 25 * 1024 * 1024
        : 100 * 1024 * 1024;
  }

  if (hasPathTraversalRisk(params.fileName)) {
    return {
      valid: false,
      safeFileName: sanitizeDocumentFileName(params.fileName),
      maxBytes,
      error: "Filename contains disallowed path characters",
    };
  }

  const safeFileName = sanitizeDocumentFileName(params.fileName);
  const allowedExts = CAMPUS_ALLOWED_MIME_EXTENSIONS[normalizedMime];
  if (!allowedExts) {
    return {
      valid: false,
      safeFileName,
      maxBytes,
      error: `Unsupported campus media MIME type: ${params.mimeType}`,
    };
  }

  if (!allowedExts.some((ext) => safeFileName.endsWith(ext))) {
    return {
      valid: false,
      safeFileName,
      maxBytes,
      error: `File extension does not match MIME type ${normalizedMime}`,
    };
  }

  if (params.fileSizeBytes <= 0 || params.fileSizeBytes > maxBytes) {
    const mb = Math.round(maxBytes / (1024 * 1024));
    return {
      valid: false,
      safeFileName,
      maxBytes,
      error: `File size exceeds maximum limit (${mb} MB) for ${params.scope}`,
    };
  }

  return { valid: true, safeFileName, maxBytes };
}

export interface SanitizedQuizQuestion
  extends Omit<QuizQuestion, "correctOptionIndex" | "explanation"> {
  correctOptionIndex?: never;
  explanation?: never;
}

export interface SanitizedQuizForStudent
  extends Omit<CourseQuizDocument, "questions"> {
  questions: SanitizedQuizQuestion[];
}

/**
 * Strips answer keys and explanations before sending a quiz to a student.
 */
export function sanitizeQuizForStudent(
  quiz: CourseQuizDocument
): SanitizedQuizForStudent {
  return {
    ...quiz,
    questions: quiz.questions.map((q) => ({
      id: q.id,
      prompt: q.prompt,
      questionType: q.questionType,
      mediaAssetId: q.mediaAssetId,
      options: q.options,
      points: q.points,
    })),
  };
}

/**
 * Checks whether a student is permitted to submit another quiz attempt.
 */
export function canStudentAttemptQuiz(params: {
  quiz: Pick<CourseQuizDocument, "status" | "maxAttempts">;
  previousAttemptsCount: number;
}): { allowed: boolean; reason?: string } {
  if (params.quiz.status !== "published") {
    return { allowed: false, reason: "Quiz is not published" };
  }
  if (params.previousAttemptsCount >= params.quiz.maxAttempts) {
    return {
      allowed: false,
      reason: `Maximum attempts reached (${params.quiz.maxAttempts})`,
    };
  }
  return { allowed: true };
}

/**
 * Auto-grades objective questions (multiple_choice, true_false) and flags short_answer
 * questions for teacher manual grading.
 */
export function gradeQuizAttempt(params: {
  quiz: Pick<CourseQuizDocument, "questions" | "passingPercentage">;
  answers: QuizAttemptAnswer[];
}): {
  autoGradedPoints: number;
  totalPoints: number;
  percentageScore: number;
  passed: boolean;
  requiresManualGrading: boolean;
  status: "submitted" | "graded";
} {
  const answerMap = new Map(params.answers.map((a) => [a.questionId, a]));
  let totalPoints = 0;
  let autoGradedPoints = 0;
  let requiresManualGrading = false;

  for (const q of params.quiz.questions) {
    totalPoints += q.points;
    const ans = answerMap.get(q.id);
    if (q.questionType === "short_answer") {
      requiresManualGrading = true;
      continue;
    }
    if (
      ans &&
      ans.selectedOptionIndex !== null &&
      q.correctOptionIndex !== null &&
      ans.selectedOptionIndex === q.correctOptionIndex
    ) {
      autoGradedPoints += q.points;
    }
  }

  const percentageScore =
    totalPoints > 0 ? Math.round((autoGradedPoints / totalPoints) * 100) : 0;
  const status = requiresManualGrading ? "submitted" : "graded";
  const passed =
    status === "graded" && percentageScore >= params.quiz.passingPercentage;

  return {
    autoGradedPoints,
    totalPoints,
    percentageScore,
    passed,
    requiresManualGrading,
    status,
  };
}

/**
 * Progressive Learning Evaluator:
 * - Enforces explicit lesson prerequisites (`prerequisiteLessonIds`).
 * - Enforces sequential module/lesson unlocking when `unlockMode === "sequential"`.
 * - Prevents unauthorized progress manipulation by checking lock state before completion.
 */
export function evaluateProgressiveLessonAccess(params: {
  unlockMode: "open" | "sequential";
  modules: CourseModuleDocument[];
  lessons: CourseLessonDocument[];
  targetLessonId: string;
  completedLessonIds: Set<string>;
}): { unlocked: boolean; missingPrerequisiteIds: string[]; reason?: string } {
  const target = params.lessons.find((l) => l.id === params.targetLessonId);
  if (!target || target.status !== "published") {
    return {
      unlocked: false,
      missingPrerequisiteIds: [],
      reason: "Lesson is not published or does not exist",
    };
  }

  // 1. Explicit prerequisite lessons
  const explicitPrereqs = target.prerequisiteLessonIds ?? [];
  const missingExplicit = explicitPrereqs.filter(
    (pid) => !params.completedLessonIds.has(pid)
  );
  if (missingExplicit.length > 0) {
    return {
      unlocked: false,
      missingPrerequisiteIds: missingExplicit,
      reason: "Complete required prerequisite lessons first",
    };
  }

  // 2. Sequential course unlocking across ordered published modules & required lessons
  if (params.unlockMode === "sequential") {
    const moduleOrder = new Map(
      params.modules
        .filter((m) => m.status === "published")
        .map((m) => [m.id, m.order])
    );
    const orderedPublished = params.lessons
      .filter((l) => l.status === "published" && moduleOrder.has(l.moduleId))
      .sort((a, b) => {
        const moA = moduleOrder.get(a.moduleId) ?? 0;
        const moB = moduleOrder.get(b.moduleId) ?? 0;
        if (moA !== moB) return moA - moB;
        return a.order - b.order;
      });

    const targetIdx = orderedPublished.findIndex(
      (l) => l.id === params.targetLessonId
    );
    if (targetIdx > 0) {
      const priorRequiredIncomplete = orderedPublished
        .slice(0, targetIdx)
        .filter(
          (l) => l.requiredForCompletion && !params.completedLessonIds.has(l.id)
        )
        .map((l) => l.id);

      if (priorRequiredIncomplete.length > 0) {
        return {
          unlocked: false,
          missingPrerequisiteIds: priorRequiredIncomplete,
          reason:
            "This course uses sequential unlocking; complete prior required lessons first",
        };
      }
    }
  }

  return { unlocked: true, missingPrerequisiteIds: [] };
}

/**
 * Specialized Music Player helpers (0.5x–2.0x speed, A-B section repeat validation).
 */
export const MUSIC_PLAYER_SPEEDS = [0.5, 0.75, 1.0, 1.25, 1.5, 1.75, 2.0] as const;

export function clampMusicPlaybackSpeed(speed: number): number {
  if (!Number.isFinite(speed)) return 1.0;
  return Math.min(Math.max(Math.round(speed * 100) / 100, 0.5), 2.0);
}

export function validateABLoopPoints(
  pointA: number | null,
  pointB: number | null,
  durationSeconds: number
): { valid: boolean; error?: string } {
  if (pointA === null || pointB === null) {
    return { valid: false, error: "Both A and B loop points must be set" };
  }
  if (pointA < 0 || pointB <= pointA || (durationSeconds > 0 && pointB > durationSeconds)) {
    return {
      valid: false,
      error: "Loop point B must be greater than A and within media duration",
    };
  }
  return { valid: true };
}
