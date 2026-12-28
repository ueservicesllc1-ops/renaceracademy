import type {
  AssessmentResultDocument,
  GradingPolicyDocument,
  RubricCriterion,
  RubricCriterionScore,
} from "@/lib/db/assessment-models";

/**
 * Proposed institutional default grading policy.
 * Stored in Firestore `institutionConfig/grading_policy` and configurable by authorized academic leadership.
 */
export const DEFAULT_GRADING_POLICY: GradingPolicyDocument = {
  id: "grading_policy",
  scaleBands: [
    { label: "Excellent", minScore: 90, maxScore: 100 },
    { label: "Very Good", minScore: 80, maxScore: 89.99 },
    { label: "Good", minScore: 70, maxScore: 79.99 },
    { label: "Developing", minScore: 60, maxScore: 69.99 },
    { label: "Needs Improvement", minScore: 0, maxScore: 59.99 },
  ],
  passingThreshold: 70,
  decimalPrecision: 1,
  displayFormat: "both",
  allowIncompleteWeightedGrade: false,
  updatedAt: "",
  updatedByUid: null,
};

export function roundScore(value: number, precision: number): number {
  const factor = Math.pow(10, Math.max(0, Math.min(2, precision)));
  return Math.round(value * factor) / factor;
}

/**
 * Validates that rubric criteria have unique IDs, positive points, and weights totaling 100%.
 */
export function validateRubricConsistency(
  criteria: RubricCriterion[],
  assessmentMaxScore: number
): { valid: boolean; error?: string; totalMaxPoints: number; totalWeight: number } {
  if (!criteria.length) {
    return {
      valid: false,
      error: "Rubric must include at least one criterion",
      totalMaxPoints: 0,
      totalWeight: 0,
    };
  }

  const seenIds = new Set<string>();
  let totalMaxPoints = 0;
  let totalWeight = 0;

  for (const c of criteria) {
    if (seenIds.has(c.id)) {
      return {
        valid: false,
        error: `Duplicate rubric criterion ID: ${c.id}`,
        totalMaxPoints,
        totalWeight,
      };
    }
    seenIds.add(c.id);

    if (c.maxPoints <= 0) {
      return {
        valid: false,
        error: `Criterion "${c.name}" must have positive maximum points`,
        totalMaxPoints,
        totalWeight,
      };
    }
    if (c.weight <= 0 || c.weight > 100) {
      return {
        valid: false,
        error: `Criterion "${c.name}" weight must be between 0 and 100`,
        totalMaxPoints,
        totalWeight,
      };
    }

    totalMaxPoints += c.maxPoints;
    totalWeight += c.weight;
  }

  if (Math.abs(totalWeight - 100) > 0.05) {
    return {
      valid: false,
      error: `Rubric criterion weights must sum to 100% (currently ${roundScore(totalWeight, 2)}%)`,
      totalMaxPoints,
      totalWeight,
    };
  }

  if (assessmentMaxScore <= 0) {
    return {
      valid: false,
      error: "Assessment maximum score must be greater than zero",
      totalMaxPoints,
      totalWeight,
    };
  }

  return {
    valid: true,
    totalMaxPoints: roundScore(totalMaxPoints, 2),
    totalWeight: roundScore(totalWeight, 2),
  };
}

/**
 * Computes a normalized score from rubric criteria scores using each criterion's weight.
 */
export function calculateRubricScore(
  criteria: RubricCriterion[],
  scores: RubricCriterionScore[],
  assessmentMaxScore: number,
  precision = 1
): { rawScore: number; percentageScore: number } {
  const scoreMap = new Map(scores.map((s) => [s.criterionId, s]));
  let weightedPct = 0;

  for (const criterion of criteria) {
    const entry = scoreMap.get(criterion.id);
    if (!entry) {
      throw new Error(`Missing rubric score for criterion "${criterion.name}"`);
    }
    if (entry.pointsAwarded < 0 || entry.pointsAwarded > criterion.maxPoints) {
      throw new Error(
        `Score for "${criterion.name}" must be between 0 and ${criterion.maxPoints}`
      );
    }
    const criterionRatio = entry.pointsAwarded / criterion.maxPoints;
    weightedPct += criterionRatio * criterion.weight;
  }

  const percentageScore = roundScore(Math.min(100, Math.max(0, weightedPct)), precision);
  const rawScore = roundScore((percentageScore / 100) * assessmentMaxScore, precision);

  return { rawScore, percentageScore };
}

/**
 * Resolves descriptive performance label and passing status from the configurable grading scale.
 */
export function resolvePerformanceBand(
  percentageScore: number,
  policy: GradingPolicyDocument = DEFAULT_GRADING_POLICY
): { label: string; passed: boolean } {
  const sorted = [...policy.scaleBands].sort((a, b) => b.minScore - a.minScore);
  const matched =
    sorted.find(
      (band) => percentageScore >= band.minScore && percentageScore <= band.maxScore + 0.01
    ) ?? sorted[sorted.length - 1];

  return {
    label: matched?.label ?? "Unclassified",
    passed: percentageScore >= policy.passingThreshold,
  };
}

export interface WeightedAssessmentInput {
  assessmentId: string;
  weight: number;
  maxScore: number;
  rawScore: number | null;
  status: "missing" | "draft" | "published";
}

export interface WeightedFinalGradeResult {
  isComplete: boolean;
  weightedPercentage: number | null;
  performanceLabel: string | null;
  passed: boolean | null;
  completedWeight: number;
  totalWeight: number;
  completedCount: number;
  totalCount: number;
}

/**
 * Computes a weighted final grade across assessments.
 * By default (`allowIncompleteWeightedGrade === false`), refuses to compute a misleading final grade
 * if any weighted assessment is still incomplete or unpublished.
 */
export function calculateWeightedFinalGrade(
  entries: WeightedAssessmentInput[],
  policy: GradingPolicyDocument = DEFAULT_GRADING_POLICY
): WeightedFinalGradeResult {
  const totalCount = entries.length;
  const totalWeight = entries.reduce((sum, e) => sum + e.weight, 0);

  if (totalCount === 0 || totalWeight <= 0) {
    return {
      isComplete: false,
      weightedPercentage: null,
      performanceLabel: null,
      passed: null,
      completedWeight: 0,
      totalWeight,
      completedCount: 0,
      totalCount,
    };
  }

  const published = entries.filter(
    (e) => e.status === "published" && e.rawScore !== null && e.maxScore > 0
  );
  const completedCount = published.length;
  const completedWeight = published.reduce((sum, e) => sum + e.weight, 0);
  const isComplete = completedCount === totalCount;

  if (!isComplete && !policy.allowIncompleteWeightedGrade) {
    return {
      isComplete: false,
      weightedPercentage: null,
      performanceLabel: null,
      passed: null,
      completedWeight,
      totalWeight,
      completedCount,
      totalCount,
    };
  }

  if (completedWeight <= 0) {
    return {
      isComplete: false,
      weightedPercentage: null,
      performanceLabel: null,
      passed: null,
      completedWeight: 0,
      totalWeight,
      completedCount,
      totalCount,
    };
  }

  const weightedSum = published.reduce((sum, e) => {
    const pct = ((e.rawScore ?? 0) / e.maxScore) * 100;
    return sum + pct * e.weight;
  }, 0);

  const weightedPercentage = roundScore(
    weightedSum / completedWeight,
    policy.decimalPrecision
  );
  const band = resolvePerformanceBand(weightedPercentage, policy);

  return {
    isComplete,
    weightedPercentage,
    performanceLabel: band.label,
    passed: band.passed,
    completedWeight,
    totalWeight,
    completedCount,
    totalCount,
  };
}

/**
 * Ensures unpublished results and private teacher notes are never exposed to students or parents.
 */
export function sanitizeResultForStudentOrParent(
  result: AssessmentResultDocument
): Omit<AssessmentResultDocument, "privateTeacherNotes"> | null {
  if (result.status !== "published") {
    return null;
  }
  const { privateTeacherNotes: _omitted, ...publicResult } = result;
  void _omitted;
  return publicResult;
}
