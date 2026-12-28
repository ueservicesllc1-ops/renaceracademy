import type {
  AssessmentDocument,
  AssessmentResultDocument,
  CompetencyAchievementState,
  GradingPolicyDocument,
  ProgressionStatus,
  StudentCompetencyProgressDocument,
} from "@/lib/db/assessment-models";
import type { CompetencyDocument, SubjectDocument } from "@/lib/db/academic-models";
import { DEFAULT_GRADING_POLICY, roundScore } from "./grading-engine";

export const ACHIEVED_COMPETENCY_STATES: readonly CompetencyAchievementState[] = [
  "competent",
  "proficient",
  "mastered",
];

export type SubjectProgressStatus =
  | "not_started"
  | "in_progress"
  | "evaluated"
  | "completed"
  | "not_achieved";

export interface SubjectProgressItem {
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  required: boolean;
  totalAssessments: number;
  completedAssessments: number;
  averagePercentage: number | null;
  status: SubjectProgressStatus;
}

export interface StudentProgressComputation {
  subjects: SubjectProgressItem[];
  completedSubjectsCount: number;
  inProgressSubjectsCount: number;
  completedAssessmentsCount: number;
  pendingAssessmentsCount: number;
  averagePercentage: number | null;
  competencyDistribution: Record<CompetencyAchievementState, number>;
  latestCompetencies: Array<{
    competencyId: string;
    title: string;
    category: string;
    latestState: CompetencyAchievementState;
    evaluationCount: number;
    lastEvaluatedAt: string | null;
    latestFeedback: string;
  }>;
  achievedCompetenciesCount: number;
  totalCompetenciesCount: number;
  eligibility: {
    status: Extract<ProgressionStatus, "not_eligible" | "eligible_for_review">;
    requiredSubjectsCompleted: boolean;
    requiredCompetenciesEvaluated: boolean;
    minimumThresholdMet: boolean;
  };
}

/**
 * Computes real student academic progress from actual subjects, assessments,
 * published results, and historical competency evaluations.
 * Never treats attendance as proof of mastery and never auto-promotes students.
 */
export function computeStudentProgressSummary(params: {
  subjects: SubjectDocument[];
  assessments: AssessmentDocument[];
  publishedResults: AssessmentResultDocument[];
  competencies: CompetencyDocument[];
  competencyHistory: StudentCompetencyProgressDocument[];
  policy?: GradingPolicyDocument;
}): StudentProgressComputation {
  const policy = params.policy ?? DEFAULT_GRADING_POLICY;
  const activeAssessments = params.assessments.filter(
    (a) => a.status !== "draft" && a.status !== "archived"
  );
  const resultByAssessmentId = new Map(
    params.publishedResults
      .filter((r) => r.status === "published")
      .map((r) => [r.assessmentId, r])
  );

  // 1. Per-subject progress
  const subjects: SubjectProgressItem[] = params.subjects.map((subj) => {
    const subjAssessments = activeAssessments.filter((a) => a.subjectId === subj.id);
    const subjResults = subjAssessments
      .map((a) => resultByAssessmentId.get(a.id))
      .filter((r): r is AssessmentResultDocument => Boolean(r));

    const avg =
      subjResults.length > 0
        ? roundScore(
            subjResults.reduce((sum, r) => sum + r.percentageScore, 0) /
              subjResults.length,
            policy.decimalPrecision
          )
        : null;

    let status: SubjectProgressStatus = "not_started";
    if (subjAssessments.length > 0 && subjResults.length === 0) {
      status = "in_progress";
    } else if (subjResults.length > 0 && subjResults.length < subjAssessments.length) {
      status = "in_progress";
    } else if (subjResults.length > 0 && subjResults.length >= subjAssessments.length) {
      status = avg !== null && avg >= policy.passingThreshold ? "completed" : "not_achieved";
    }

    return {
      subjectId: subj.id,
      subjectCode: subj.code,
      subjectName: subj.name.en || subj.name.es,
      required: subj.required,
      totalAssessments: subjAssessments.length,
      completedAssessments: subjResults.length,
      averagePercentage: avg,
      status,
    };
  });

  const completedSubjectsCount = subjects.filter((s) => s.status === "completed").length;
  const inProgressSubjectsCount = subjects.filter((s) => s.status === "in_progress").length;

  // 2. Assessment completion & overall published average
  const completedAssessmentsCount = activeAssessments.filter((a) =>
    resultByAssessmentId.has(a.id)
  ).length;
  const pendingAssessmentsCount = Math.max(
    0,
    activeAssessments.length - completedAssessmentsCount
  );

  const publishedList = Array.from(resultByAssessmentId.values());
  const averagePercentage =
    publishedList.length > 0
      ? roundScore(
          publishedList.reduce((sum, r) => sum + r.percentageScore, 0) /
            publishedList.length,
          policy.decimalPrecision
        )
      : null;

  // 3. Competency achievement (preserving historical evaluations, reducing to latest state)
  const historyByComp = new Map<string, StudentCompetencyProgressDocument[]>();
  for (const entry of params.competencyHistory) {
    const existing = historyByComp.get(entry.competencyId) ?? [];
    existing.push(entry);
    historyByComp.set(entry.competencyId, existing);
  }

  const competencyDistribution: Record<CompetencyAchievementState, number> = {
    not_assessed: 0,
    beginning: 0,
    developing: 0,
    competent: 0,
    proficient: 0,
    mastered: 0,
  };

  const latestCompetencies = params.competencies.map((comp) => {
    const entries = (historyByComp.get(comp.id) ?? []).sort((a, b) =>
      b.evaluatedAt.localeCompare(a.evaluatedAt)
    );
    const latest = entries[0] ?? null;
    const latestState: CompetencyAchievementState = latest?.state ?? "not_assessed";
    competencyDistribution[latestState] += 1;

    return {
      competencyId: comp.id,
      title: comp.title,
      category: comp.category,
      latestState,
      evaluationCount: entries.length,
      lastEvaluatedAt: latest?.evaluatedAt ?? null,
      latestFeedback: latest?.feedback ?? "",
    };
  });

  const achievedCompetenciesCount = latestCompetencies.filter((c) =>
    ACHIEVED_COMPETENCY_STATES.includes(c.latestState)
  ).length;
  const totalCompetenciesCount = params.competencies.length;

  // 4. Progression eligibility check (never auto-promotes; only marks eligible_for_review)
  const requiredSubjects = subjects.filter((s) => s.required);
  const requiredSubjectsCompleted =
    requiredSubjects.length > 0 &&
    requiredSubjects.every((s) => s.status === "completed");

  const requiredCompetenciesEvaluated =
    totalCompetenciesCount > 0 &&
    latestCompetencies.every((c) => c.latestState !== "not_assessed") &&
    achievedCompetenciesCount === totalCompetenciesCount;

  const minimumThresholdMet =
    averagePercentage !== null && averagePercentage >= policy.passingThreshold;

  const isEligible =
    requiredSubjectsCompleted &&
    requiredCompetenciesEvaluated &&
    minimumThresholdMet;

  return {
    subjects,
    completedSubjectsCount,
    inProgressSubjectsCount,
    completedAssessmentsCount,
    pendingAssessmentsCount,
    averagePercentage,
    competencyDistribution,
    latestCompetencies,
    achievedCompetenciesCount,
    totalCompetenciesCount,
    eligibility: {
      status: isEligible ? "eligible_for_review" : "not_eligible",
      requiredSubjectsCompleted,
      requiredCompetenciesEvaluated,
      minimumThresholdMet,
    },
  };
}
