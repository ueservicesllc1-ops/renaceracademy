import type {
  CompetencyDocument,
  CompetencyDomainType,
  CompetencyTargetState,
  SubjectDocument,
} from "@/lib/db/academic-models";
import type {
  AssessmentDocument,
  AssessmentResultDocument,
  CompetencyAchievementState,
  StudentCompetencyProgressDocument,
} from "@/lib/db/assessment-models";
import {
  DEFAULT_ACADEMIC_QUALITY_POLICY,
  type AcademicQualityPolicyDocument,
} from "@/lib/db/academic-quality-models";
import { roundScore } from "@/lib/assessments/grading-engine";

// =============================================================================
// Phase 16.1 — Learning Outcomes & Competency Gap Pure Domain Engine
// =============================================================================

export const COMPETENCY_STATE_RANK: Record<CompetencyAchievementState, number> = {
  not_assessed: 0,
  beginning: 1,
  developing: 2,
  competent: 3,
  proficient: 4,
  mastered: 5,
};

export type OutcomeEvaluationStatus =
  | "unevaluated"
  | "evaluated_below_target"
  | "achieved";

export interface CompetencyOutcomeItem {
  competencyId: string;
  programId: string;
  academicLevelId: string;
  subjectId: string | null;
  domainType: CompetencyDomainType;
  category: string;
  title: string;
  targetState: CompetencyTargetState;
  latestState: CompetencyAchievementState;
  status: OutcomeEvaluationStatus;
  evaluationCount: number;
  lastEvaluatedAt: string | null;
  latestEvidence: string;
  latestFeedback: string;
  /** Number of published assessments referencing this competency that have a published result. */
  linkedPublishedResultsCount: number;
  /** Real average across linked published results, or null if none exist (NEVER coerced to 0). */
  linkedPublishedAveragePct: number | null;
}

export interface DomainOutcomeSummary {
  domainType: CompetencyDomainType;
  totalCompetencies: number;
  achievedCount: number;
  evaluatedBelowTargetCount: number;
  unevaluatedCount: number;
  /** Mastery % over EVALUATED competencies only (null if none evaluated yet). */
  demonstratedMasteryOverEvaluatedPct: number | null;
  /** Mastery % over ALL required competencies (null if 0 required). */
  overallTargetCompletionPct: number | null;
}

export interface StudentLearningOutcomesSummary {
  items: CompetencyOutcomeItem[];
  byDomain: Record<CompetencyDomainType, DomainOutcomeSummary>;
  totalRequired: number;
  achievedCount: number;
  evaluatedBelowTargetCount: number;
  unevaluatedCount: number;
  /** Explicitly separates missing evaluations from evaluated learning gaps. */
  evaluatedGaps: CompetencyOutcomeItem[];
  unevaluatedOutcomes: CompetencyOutcomeItem[];
  hasSufficientData: boolean;
}

export interface RecurringDifficultyArea {
  entityType: "competency" | "subject";
  entityId: string;
  title: string;
  programId: string;
  academicLevelId: string;
  domainType: CompetencyDomainType | "mixed";
  evaluatedStudentsCount: number;
  belowTargetStudentsCount: number;
  unevaluatedStudentsCount: number;
  belowTargetRatePct: number;
  averagePublishedScorePct: number | null;
}

export function resolveCompetencyDomain(
  comp: Pick<CompetencyDocument, "domainType">
): CompetencyDomainType {
  return comp.domainType ?? "integrated";
}

export function resolveTargetAchievementState(
  comp: Pick<CompetencyDocument, "targetAchievementState">
): CompetencyTargetState {
  return comp.targetAchievementState ?? "competent";
}

export function classifyCompetencyOutcome(
  latestState: CompetencyAchievementState,
  targetState: CompetencyTargetState
): OutcomeEvaluationStatus {
  if (latestState === "not_assessed") {
    return "unevaluated";
  }
  return COMPETENCY_STATE_RANK[latestState] >= COMPETENCY_STATE_RANK[targetState]
    ? "achieved"
    : "evaluated_below_target";
}

/**
 * Computes measurable learning outcomes for a student from real competencies,
 * append-only competency evaluations, and published assessment results.
 *
 * Rules:
 * - Missing evaluations are classified as `unevaluated`, NEVER as failure or zero.
 * - Missing assessment results remain `null`, NEVER coerced to 0.
 * - Theoretical, practical, and integrated domains are tracked separately.
 */
export function evaluateStudentLearningOutcomes(params: {
  competencies: CompetencyDocument[];
  competencyHistory: StudentCompetencyProgressDocument[];
  assessments: AssessmentDocument[];
  publishedResults: AssessmentResultDocument[];
  subjectIdFilter?: string | null;
}): StudentLearningOutcomesSummary {
  const activeCompetencies = params.competencies.filter(
    (c) =>
      c.status === "active" &&
      (!params.subjectIdFilter || c.subjectId === params.subjectIdFilter)
  );

  const historyByComp = new Map<string, StudentCompetencyProgressDocument[]>();
  for (const entry of params.competencyHistory) {
    const arr = historyByComp.get(entry.competencyId) ?? [];
    arr.push(entry);
    historyByComp.set(entry.competencyId, arr);
  }

  const publishedByAssessment = new Map<string, AssessmentResultDocument>();
  for (const r of params.publishedResults) {
    if (r.status === "published") {
      publishedByAssessment.set(r.assessmentId, r);
    }
  }

  const assessmentsByComp = new Map<string, AssessmentDocument[]>();
  for (const a of params.assessments) {
    if (a.status === "draft" || a.status === "archived") continue;
    for (const cid of a.competencyIds) {
      const arr = assessmentsByComp.get(cid) ?? [];
      arr.push(a);
      assessmentsByComp.set(cid, arr);
    }
  }

  const items: CompetencyOutcomeItem[] = activeCompetencies.map((comp) => {
    const domainType = resolveCompetencyDomain(comp);
    const targetState = resolveTargetAchievementState(comp);
    const entries = (historyByComp.get(comp.id) ?? []).sort((a, b) =>
      b.evaluatedAt.localeCompare(a.evaluatedAt)
    );
    const latest = entries[0] ?? null;
    const latestState: CompetencyAchievementState =
      latest?.state ?? "not_assessed";
    const status = classifyCompetencyOutcome(latestState, targetState);

    const linkedAssessments = assessmentsByComp.get(comp.id) ?? [];
    const linkedResults = linkedAssessments
      .map((a) => publishedByAssessment.get(a.id))
      .filter((r): r is AssessmentResultDocument => Boolean(r));

    const linkedPublishedAveragePct =
      linkedResults.length > 0
        ? roundScore(
            linkedResults.reduce((sum, r) => sum + r.percentageScore, 0) /
              linkedResults.length,
            1
          )
        : null;

    return {
      competencyId: comp.id,
      programId: comp.programId,
      academicLevelId: comp.academicLevelId,
      subjectId: comp.subjectId ?? null,
      domainType,
      category: comp.category,
      title: comp.title,
      targetState,
      latestState,
      status,
      evaluationCount: entries.length,
      lastEvaluatedAt: latest?.evaluatedAt ?? null,
      latestEvidence: latest?.evidence ?? "",
      latestFeedback: latest?.feedback ?? "",
      linkedPublishedResultsCount: linkedResults.length,
      linkedPublishedAveragePct,
    };
  });

  const buildDomainSummary = (
    domainType: CompetencyDomainType
  ): DomainOutcomeSummary => {
    const domItems = items.filter((i) => i.domainType === domainType);
    const achievedCount = domItems.filter((i) => i.status === "achieved").length;
    const evaluatedBelowTargetCount = domItems.filter(
      (i) => i.status === "evaluated_below_target"
    ).length;
    const unevaluatedCount = domItems.filter(
      (i) => i.status === "unevaluated"
    ).length;
    const evaluatedTotal = achievedCount + evaluatedBelowTargetCount;

    return {
      domainType,
      totalCompetencies: domItems.length,
      achievedCount,
      evaluatedBelowTargetCount,
      unevaluatedCount,
      demonstratedMasteryOverEvaluatedPct:
        evaluatedTotal > 0
          ? roundScore((achievedCount / evaluatedTotal) * 100, 1)
          : null,
      overallTargetCompletionPct:
        domItems.length > 0
          ? roundScore((achievedCount / domItems.length) * 100, 1)
          : null,
    };
  };

  const byDomain: Record<CompetencyDomainType, DomainOutcomeSummary> = {
    theoretical: buildDomainSummary("theoretical"),
    practical: buildDomainSummary("practical"),
    integrated: buildDomainSummary("integrated"),
  };

  const achievedCount = items.filter((i) => i.status === "achieved").length;
  const evaluatedGaps = items.filter((i) => i.status === "evaluated_below_target");
  const unevaluatedOutcomes = items.filter((i) => i.status === "unevaluated");

  return {
    items,
    byDomain,
    totalRequired: items.length,
    achievedCount,
    evaluatedBelowTargetCount: evaluatedGaps.length,
    unevaluatedCount: unevaluatedOutcomes.length,
    evaluatedGaps,
    unevaluatedOutcomes,
    hasSufficientData: achievedCount + evaluatedGaps.length > 0,
  };
}

/**
 * Identifies competencies and subjects with recurring academic difficulty
 * across a cohort of students.
 *
 * Rules:
 * - Excludes unevaluated students from the difficulty denominator (missing != failure).
 * - Respects `policy.minSampleSizeForConsistency` and `policy.recurringDifficultyThresholdPct`.
 */
export function identifyRecurringDifficultyAreas(params: {
  studentIds: string[];
  competencies: CompetencyDocument[];
  competencyHistory: StudentCompetencyProgressDocument[];
  subjects: SubjectDocument[];
  publishedResults: AssessmentResultDocument[];
  passingThreshold: number;
  policy?: AcademicQualityPolicyDocument;
}): RecurringDifficultyArea[] {
  const policy = params.policy ?? DEFAULT_ACADEMIC_QUALITY_POLICY;
  const results: RecurringDifficultyArea[] = [];
  const activeCompetencies = params.competencies.filter(
    (c) => c.status === "active"
  );

  // 1. Per-competency recurring difficulty
  for (const comp of activeCompetencies) {
    const target = resolveTargetAchievementState(comp);
    let evaluatedCount = 0;
    let belowTargetCount = 0;
    let unevaluatedCount = 0;

    for (const sid of params.studentIds) {
      const entries = params.competencyHistory
        .filter((e) => e.studentId === sid && e.competencyId === comp.id)
        .sort((a, b) => b.evaluatedAt.localeCompare(a.evaluatedAt));
      const latest = entries[0];
      if (!latest || latest.state === "not_assessed") {
        unevaluatedCount += 1;
        continue;
      }
      evaluatedCount += 1;
      if (classifyCompetencyOutcome(latest.state, target) === "evaluated_below_target") {
        belowTargetCount += 1;
      }
    }

    if (evaluatedCount >= policy.minSampleSizeForConsistency) {
      const belowTargetRatePct = roundScore(
        (belowTargetCount / evaluatedCount) * 100,
        1
      );
      if (belowTargetRatePct >= policy.recurringDifficultyThresholdPct) {
        results.push({
          entityType: "competency",
          entityId: comp.id,
          title: comp.title,
          programId: comp.programId,
          academicLevelId: comp.academicLevelId,
          domainType: resolveCompetencyDomain(comp),
          evaluatedStudentsCount: evaluatedCount,
          belowTargetStudentsCount: belowTargetCount,
          unevaluatedStudentsCount: unevaluatedCount,
          belowTargetRatePct,
          averagePublishedScorePct: null,
        });
      }
    }
  }

  // 2. Per-subject recurring difficulty based on published assessment results
  const publishedOnly = params.publishedResults.filter(
    (r) => r.status === "published"
  );

  for (const subj of params.subjects.filter((s) => s.status === "active")) {
    const subjResults = publishedOnly.filter((r) => r.subjectId === subj.id);
    const byStudent = new Map<string, number[]>();
    for (const r of subjResults) {
      const arr = byStudent.get(r.studentId) ?? [];
      arr.push(r.percentageScore);
      byStudent.set(r.studentId, arr);
    }

    const evaluatedStudentsCount = byStudent.size;
    if (evaluatedStudentsCount < policy.minSampleSizeForConsistency) continue;

    let belowTargetStudentsCount = 0;
    let sumAverages = 0;
    for (const scores of byStudent.values()) {
      const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
      sumAverages += avg;
      if (avg < params.passingThreshold) {
        belowTargetStudentsCount += 1;
      }
    }

    const belowTargetRatePct = roundScore(
      (belowTargetStudentsCount / evaluatedStudentsCount) * 100,
      1
    );
    if (belowTargetRatePct >= policy.recurringDifficultyThresholdPct) {
      results.push({
        entityType: "subject",
        entityId: subj.id,
        title: subj.name.en || subj.name.es,
        programId: subj.programId,
        academicLevelId: subj.academicLevelId,
        domainType: subj.isTransversalTheory ? "theoretical" : "mixed",
        evaluatedStudentsCount,
        belowTargetStudentsCount,
        unevaluatedStudentsCount: Math.max(
          0,
          params.studentIds.length - evaluatedStudentsCount
        ),
        belowTargetRatePct,
        averagePublishedScorePct: roundScore(
          sumAverages / evaluatedStudentsCount,
          1
        ),
      });
    }
  }

  return results.sort((a, b) => b.belowTargetRatePct - a.belowTargetRatePct);
}
