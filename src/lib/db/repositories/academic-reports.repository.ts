import type { CompetencyAchievementState } from "@/lib/db/assessment-models";
import { roundScore } from "@/lib/assessments/grading-engine";
import {
  getGradingPolicy,
  listAssessmentResults,
  listAssessments,
  listSubmissions,
} from "./assessments.repository";
import {
  listCompetencyProgress,
  listProgressionRequests,
} from "./competencies-progress.repository";

export interface AcademicReportSummary {
  totalAssessments: number;
  publishedAssessments: number;
  totalSubmissions: number;
  evaluatedResultsCount: number;
  pendingEvaluationsCount: number;
  completionRatePercentage: number | null;
  averagePerformancePercentage: number | null;
  passingThreshold: number;
  studentsNeedingSupportCount: number;
  studentsNeedingSupportIds: string[];
  competencyDistribution: Record<CompetencyAchievementState, number>;
  progressionSummary: {
    underReview: number;
    approved: number;
    rejected: number;
  };
  sampleSizeWarning: boolean;
}

export async function getAcademicReportSummary(filters?: {
  programId?: string;
  academicLevelId?: string;
  teacherId?: string;
  subjectId?: string;
  classGroupId?: string;
}): Promise<AcademicReportSummary> {
  const [policy, assessments, submissions, results, competencies, progressions] =
    await Promise.all([
      getGradingPolicy(),
      listAssessments({
        programId: filters?.programId,
        academicLevelId: filters?.academicLevelId,
        teacherId: filters?.teacherId,
        subjectId: filters?.subjectId,
        classGroupId: filters?.classGroupId,
      }),
      listSubmissions({ classGroupId: filters?.classGroupId }),
      listAssessmentResults({
        classGroupId: filters?.classGroupId,
        teacherId: filters?.teacherId,
      }),
      listCompetencyProgress({
        programId: filters?.programId,
        academicLevelId: filters?.academicLevelId,
      }),
      listProgressionRequests({ programId: filters?.programId }),
    ]);

  const assessmentIds = new Set(assessments.map((a) => a.id));
  const filteredSubmissions = submissions.filter((s) =>
    assessmentIds.has(s.assessmentId)
  );
  const filteredResults = results.filter((r) => assessmentIds.has(r.assessmentId));
  const publishedResults = filteredResults.filter((r) => r.status === "published");

  const pendingEvaluationsCount = filteredSubmissions.filter(
    (s) => s.status === "submitted" || s.status === "late" || s.status === "under_review"
  ).length;

  const completionRatePercentage =
    filteredSubmissions.length > 0
      ? roundScore((publishedResults.length / filteredSubmissions.length) * 100, 1)
      : null;

  const averagePerformancePercentage =
    publishedResults.length > 0
      ? roundScore(
          publishedResults.reduce((sum, r) => sum + r.percentageScore, 0) /
            publishedResults.length,
          policy.decimalPrecision
        )
      : null;

  // Group published results by student to identify students below passing threshold
  const studentScores = new Map<string, number[]>();
  for (const r of publishedResults) {
    const arr = studentScores.get(r.studentId) ?? [];
    arr.push(r.percentageScore);
    studentScores.set(r.studentId, arr);
  }
  const studentsNeedingSupportIds: string[] = [];
  for (const [studentId, scores] of studentScores.entries()) {
    const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
    if (avg < policy.passingThreshold) {
      studentsNeedingSupportIds.push(studentId);
    }
  }

  const competencyDistribution: Record<CompetencyAchievementState, number> = {
    not_assessed: 0,
    beginning: 0,
    developing: 0,
    competent: 0,
    proficient: 0,
    mastered: 0,
  };
  for (const c of competencies) {
    competencyDistribution[c.state] += 1;
  }

  const progressionSummary = {
    underReview: progressions.filter((p) => p.status === "under_review").length,
    approved: progressions.filter((p) => p.status === "approved").length,
    rejected: progressions.filter((p) => p.status === "rejected").length,
  };

  return {
    totalAssessments: assessments.length,
    publishedAssessments: assessments.filter(
      (a) => a.status === "published" || a.status === "open" || a.status === "completed"
    ).length,
    totalSubmissions: filteredSubmissions.length,
    evaluatedResultsCount: publishedResults.length,
    pendingEvaluationsCount,
    completionRatePercentage,
    averagePerformancePercentage,
    passingThreshold: policy.passingThreshold,
    studentsNeedingSupportCount: studentsNeedingSupportIds.length,
    studentsNeedingSupportIds,
    competencyDistribution,
    progressionSummary,
    sampleSizeWarning: publishedResults.length < 5,
  };
}
