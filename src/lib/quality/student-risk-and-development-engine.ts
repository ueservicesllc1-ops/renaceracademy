import type { CompetencyDocument } from "@/lib/db/academic-models";
import type {
  AssessmentDocument,
  AssessmentResultDocument,
  AssessmentSubmissionDocument,
  AssessmentType,
  GradingPolicyDocument,
  StudentCompetencyProgressDocument,
} from "@/lib/db/assessment-models";
import type { AttendanceDocument } from "@/lib/db/operations-models";
import type { PracticeLogDocument } from "@/lib/db/academic-operations-models";
import {
  DEFAULT_ACADEMIC_QUALITY_POLICY,
  type AcademicQualityPolicyDocument,
  type AcademicRiskLevel,
  type RiskSignalCode,
} from "@/lib/db/academic-quality-models";
import { DEFAULT_GRADING_POLICY, roundScore } from "@/lib/assessments/grading-engine";
import {
  classifyCompetencyOutcome,
  resolveCompetencyDomain,
  resolveTargetAchievementState,
} from "./learning-outcomes-engine";

// =============================================================================
// Phase 16.1 — Student Academic Risk & Practical Development Pure Domain Engine
// =============================================================================

export const PRACTICAL_ASSESSMENT_TYPES: readonly AssessmentType[] = [
  "practical_instrument",
  "vocal_technique",
  "rhythm_timing",
  "ear_training",
  "performance",
  "music_production_project",
];

export interface RiskAlertSignal {
  code: RiskSignalCode;
  severity: "advisory" | "moderate" | "high";
  /** Strictly explanatory — never triggers automatic sanctions. */
  explanation: string;
  evidence: Record<string, string | number | boolean | null>;
}

export interface PracticalDimensionMetric {
  criterionId: string;
  evaluationsCount: number;
  averagePointsAwarded: number;
  latestLevel: string;
  latestComment: string;
}

export interface PracticalMusicProfile {
  /** Teacher-verified practical evaluation summary (STRICTLY separated from student practice logs). */
  practicalEvaluationsCount: number;
  practicalAveragePercentage: number | null;
  verifiedMediaSubmissionsCount: number;
  rubricDimensions: PracticalDimensionMetric[];
  /** Student self-declared practice activity — advisory only, never a competency substitute. */
  studentDeclaredPractice: {
    logsCount: number;
    totalMinutes: number;
    lastPracticeDate: string | null;
    isAdvisoryOnly: true;
  };
}

export interface CompetencyEvolutionEntry {
  competencyId: string;
  title: string;
  domainType: "theoretical" | "practical" | "integrated";
  history: Array<{
    state: string;
    evaluatedAt: string;
    assessmentId: string | null;
    evidence: string;
  }>;
}

export interface StudentRecommendation {
  category: "competency" | "assessment" | "attendance" | "practical_skill";
  title: string;
  rationale: string;
  relatedEntityId: string | null;
}

export interface StudentRiskAndDevelopmentReport {
  studentId: string;
  riskLevel: AcademicRiskLevel;
  /** Explicit architectural safeguard: risk reports are advisory only and never auto-sanction. */
  advisoryOnly: true;
  automaticSanctionsAllowed: false;
  signals: RiskAlertSignal[];
  metrics: {
    publishedResultsCount: number;
    publishedAveragePercentage: number | null;
    recentTrendDeltaPct: number | null;
    attendanceRecordsCount: number;
    attendanceRatePct: number | null;
    consecutiveUnexcusedAbsences: number;
    overdueAssessmentsCount: number;
    evaluatedCompetenciesCount: number;
    belowTargetCompetenciesCount: number;
    unevaluatedCompetenciesCount: number;
  };
  practicalProfile: PracticalMusicProfile;
  competencyEvolution: CompetencyEvolutionEntry[];
  recommendations: StudentRecommendation[];
}

/**
 * Computes multi-signal academic risk and practical musical development strictly
 * from real stored records.
 *
 * Safeguards:
 * - Practice logs are strictly advisory and NEVER penalize a student or elevate risk.
 * - Missing grades remain `null` and are distinguished from actual `0%` published grades.
 * - Unevaluated competencies are kept separate from evaluated-below-target competencies.
 * - Empty datasets return `riskLevel: "insufficient_data"`.
 * - Output is strictly advisory; human authorization is required for any intervention.
 */
export function computeStudentRiskAndDevelopment(params: {
  studentId: string;
  assessments: AssessmentDocument[];
  submissions: AssessmentSubmissionDocument[];
  publishedResults: AssessmentResultDocument[];
  attendance: AttendanceDocument[];
  competencies: CompetencyDocument[];
  competencyHistory: StudentCompetencyProgressDocument[];
  practiceLogs: PracticeLogDocument[];
  gradingPolicy?: GradingPolicyDocument | null;
  qualityPolicy?: AcademicQualityPolicyDocument | null;
  asOfDate?: string; // YYYY-MM-DD
}): StudentRiskAndDevelopmentReport {
  const qPolicy = params.qualityPolicy ?? DEFAULT_ACADEMIC_QUALITY_POLICY;
  const passingThreshold =
    params.gradingPolicy?.passingThreshold ?? qPolicy.passingGradeFallback;
  const decimalPrecision =
    params.gradingPolicy?.decimalPrecision ?? DEFAULT_GRADING_POLICY.decimalPrecision;
  const asOfDate = params.asOfDate ?? new Date().toISOString().slice(0, 10);

  const signals: RiskAlertSignal[] = [];
  const recommendations: StudentRecommendation[] = [];

  // 1. Published assessment grades & recent trend
  const published = params.publishedResults
    .filter((r) => r.studentId === params.studentId && r.status === "published")
    .sort((a, b) => a.evaluatedAt.localeCompare(b.evaluatedAt));

  const publishedAveragePercentage =
    published.length > 0
      ? roundScore(
          published.reduce((sum, r) => sum + r.percentageScore, 0) /
            published.length,
          decimalPrecision
        )
      : null;

  if (
    publishedAveragePercentage !== null &&
    publishedAveragePercentage < passingThreshold
  ) {
    const gap = roundScore(passingThreshold - publishedAveragePercentage, 1);
    signals.push({
      code: "below_passing_average",
      severity: gap >= 15 ? "high" : "moderate",
      explanation: `Published grade average (${publishedAveragePercentage}%) is below the institutional passing threshold (${passingThreshold}%).`,
      evidence: {
        publishedAveragePercentage,
        passingThreshold,
        publishedResultsCount: published.length,
      },
    });
  }

  let recentTrendDeltaPct: number | null = null;
  if (published.length >= 4) {
    const mid = Math.floor(published.length / 2);
    const earlier = published.slice(0, mid);
    const recent = published.slice(mid);
    const earlierAvg =
      earlier.reduce((s, r) => s + r.percentageScore, 0) / earlier.length;
    const recentAvg =
      recent.reduce((s, r) => s + r.percentageScore, 0) / recent.length;
    recentTrendDeltaPct = roundScore(recentAvg - earlierAvg, 1);

    if (recentTrendDeltaPct <= -qPolicy.gradeDeclineAlertDeltaPct) {
      signals.push({
        code: "declining_grade_trend",
        severity: "moderate",
        explanation: `Recent published grades declined by ${Math.abs(
          recentTrendDeltaPct
        )} percentage points compared to earlier evaluations.`,
        evidence: {
          earlierAverage: roundScore(earlierAvg, 1),
          recentAverage: roundScore(recentAvg, 1),
          deltaPct: recentTrendDeltaPct,
        },
      });
    }
  }

  // 2. Attendance rate & trailing consecutive unexcused absences
  const studentAttendance = params.attendance
    .filter((a) => a.studentId === params.studentId)
    .sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate));

  const attendedCount = studentAttendance.filter(
    (a) => a.status === "present" || a.status === "late" || a.status === "excused"
  ).length;

  const attendanceRatePct =
    studentAttendance.length > 0
      ? roundScore((attendedCount / studentAttendance.length) * 100, 1)
      : null;

  let consecutiveUnexcusedAbsences = 0;
  for (let i = studentAttendance.length - 1; i >= 0; i--) {
    if (studentAttendance[i].status === "absent") {
      consecutiveUnexcusedAbsences += 1;
    } else {
      break;
    }
  }

  if (studentAttendance.length >= 3 && attendanceRatePct !== null) {
    if (attendanceRatePct < qPolicy.attendanceHighRiskThresholdPct) {
      signals.push({
        code: "critical_attendance_drop",
        severity: "high",
        explanation: `Attendance rate (${attendanceRatePct}%) is below the high-risk threshold (${qPolicy.attendanceHighRiskThresholdPct}%).`,
        evidence: {
          attendanceRatePct,
          totalSessionsRecorded: studentAttendance.length,
          thresholdPct: qPolicy.attendanceHighRiskThresholdPct,
        },
      });
    } else if (attendanceRatePct < qPolicy.attendanceWarningThresholdPct) {
      signals.push({
        code: "low_attendance_warning",
        severity: "moderate",
        explanation: `Attendance rate (${attendanceRatePct}%) is below the warning threshold (${qPolicy.attendanceWarningThresholdPct}%).`,
        evidence: {
          attendanceRatePct,
          totalSessionsRecorded: studentAttendance.length,
          thresholdPct: qPolicy.attendanceWarningThresholdPct,
        },
      });
    }
  }

  if (consecutiveUnexcusedAbsences >= qPolicy.consecutiveAbsencesRiskThreshold) {
    signals.push({
      code: "consecutive_unexcused_absences",
      severity: "high",
      explanation: `Student has ${consecutiveUnexcusedAbsences} consecutive unexcused absences.`,
      evidence: {
        consecutiveUnexcusedAbsences,
        threshold: qPolicy.consecutiveAbsencesRiskThreshold,
      },
    });
    recommendations.push({
      category: "attendance",
      title: "Schedule Attendance Check-In",
      rationale: `${consecutiveUnexcusedAbsences} consecutive unexcused absences recorded.`,
      relatedEntityId: null,
    });
  }

  // 3. Overdue or missing active assessments
  const subByAssessment = new Map(
    params.submissions
      .filter((s) => s.studentId === params.studentId)
      .map((s) => [s.assessmentId, s])
  );
  const resByAssessment = new Map(published.map((r) => [r.assessmentId, r]));

  const overdueAssessments = params.assessments.filter((a) => {
    if (a.status !== "published" && a.status !== "open") return false;
    if (!a.submissionDeadline) return false;
    const deadlineDate = a.submissionDeadline.slice(0, 10);
    if (deadlineDate >= asOfDate) return false;
    const sub = subByAssessment.get(a.id);
    const hasResult = resByAssessment.has(a.id);
    if (hasResult) return false;
    return !sub || sub.status === "not_started" || sub.status === "returned_for_revision";
  });

  if (overdueAssessments.length >= qPolicy.overdueAssignmentsRiskThreshold) {
    signals.push({
      code: "overdue_or_missing_assessments",
      severity:
        overdueAssessments.length >= qPolicy.overdueAssignmentsRiskThreshold + 2
          ? "high"
          : "moderate",
      explanation: `${overdueAssessments.length} active assessment(s) are past their submission deadline without completion.`,
      evidence: {
        overdueAssessmentsCount: overdueAssessments.length,
        threshold: qPolicy.overdueAssignmentsRiskThreshold,
      },
    });
    for (const oa of overdueAssessments.slice(0, 3)) {
      recommendations.push({
        category: "assessment",
        title: `Complete Overdue Assessment: ${oa.title}`,
        rationale: `Submission deadline (${oa.submissionDeadline?.slice(0, 10)}) has passed.`,
        relatedEntityId: oa.id,
      });
    }
  }

  // 4. Competency evaluation gaps & historical evolution
  const studentCompHistory = params.competencyHistory.filter(
    (h) => h.studentId === params.studentId
  );
  const activeCompetencies = params.competencies.filter(
    (c) => c.status === "active"
  );

  let evaluatedCompetenciesCount = 0;
  let belowTargetCompetenciesCount = 0;
  let unevaluatedCompetenciesCount = 0;
  let stalledCount = 0;
  const competencyEvolution: CompetencyEvolutionEntry[] = [];

  for (const comp of activeCompetencies) {
    const entries = studentCompHistory
      .filter((h) => h.competencyId === comp.id)
      .sort((a, b) => a.evaluatedAt.localeCompare(b.evaluatedAt));

    if (entries.length === 0) {
      unevaluatedCompetenciesCount += 1;
      continue;
    }

    competencyEvolution.push({
      competencyId: comp.id,
      title: comp.title,
      domainType: resolveCompetencyDomain(comp),
      history: entries.map((e) => ({
        state: e.state,
        evaluatedAt: e.evaluatedAt,
        assessmentId: e.assessmentId,
        evidence: e.evidence,
      })),
    });

    const latest = entries[entries.length - 1];
    const target = resolveTargetAchievementState(comp);
    const outcome = classifyCompetencyOutcome(latest.state, target);

    if (outcome === "unevaluated") {
      unevaluatedCompetenciesCount += 1;
    } else {
      evaluatedCompetenciesCount += 1;
      if (outcome === "evaluated_below_target") {
        belowTargetCompetenciesCount += 1;
        if (entries.length >= 2) stalledCount += 1;
        recommendations.push({
          category: "competency",
          title: `Reinforce Competency: ${comp.title}`,
          rationale: `Evaluated at "${latest.state}" (target: "${target}").`,
          relatedEntityId: comp.id,
        });
      }
    }
  }

  if (stalledCount >= 1 || belowTargetCompetenciesCount >= 2) {
    signals.push({
      code: "stalled_required_competencies",
      severity: stalledCount >= 2 ? "high" : "moderate",
      explanation: `${belowTargetCompetenciesCount} evaluated competency(ies) remain below target (${stalledCount} stalled across multiple evaluations).`,
      evidence: {
        belowTargetCompetenciesCount,
        stalledCount,
        evaluatedCompetenciesCount,
      },
    });
  }

  // 5. Practical music profile (teacher-verified vs. student-declared practice logs)
  const assessmentById = new Map(params.assessments.map((a) => [a.id, a]));
  const practicalResults = published.filter((r) => {
    const a = assessmentById.get(r.assessmentId);
    return a ? PRACTICAL_ASSESSMENT_TYPES.includes(a.assessmentType) : false;
  });

  const practicalAveragePercentage =
    practicalResults.length > 0
      ? roundScore(
          practicalResults.reduce((s, r) => s + r.percentageScore, 0) /
            practicalResults.length,
          decimalPrecision
        )
      : null;

  const criterionMap = new Map<
    string,
    { sum: number; count: number; latestLevel: string; latestComment: string }
  >();
  for (const r of practicalResults) {
    for (const rs of r.rubricScores) {
      const cur = criterionMap.get(rs.criterionId) ?? {
        sum: 0,
        count: 0,
        latestLevel: rs.performanceLevel,
        latestComment: rs.comment,
      };
      cur.sum += rs.pointsAwarded;
      cur.count += 1;
      cur.latestLevel = rs.performanceLevel;
      cur.latestComment = rs.comment;
      criterionMap.set(rs.criterionId, cur);
    }
  }

  const rubricDimensions: PracticalDimensionMetric[] = Array.from(
    criterionMap.entries()
  ).map(([criterionId, v]) => ({
    criterionId,
    evaluationsCount: v.count,
    averagePointsAwarded: roundScore(v.sum / v.count, 1),
    latestLevel: v.latestLevel,
    latestComment: v.latestComment,
  }));

  const verifiedMediaSubmissionsCount = params.submissions.filter(
    (s) =>
      s.studentId === params.studentId &&
      Boolean(s.mediaAssetId) &&
      (s.submissionType === "audio_reference" ||
        s.submissionType === "video_reference")
  ).length;

  // Student-declared practice logs: strictly advisory, NEVER penalizes riskLevel
  const studentLogs = params.practiceLogs
    .filter((l) => l.studentId === params.studentId)
    .sort((a, b) => b.practiceDate.localeCompare(a.practiceDate));

  const practicalProfile: PracticalMusicProfile = {
    practicalEvaluationsCount: practicalResults.length,
    practicalAveragePercentage,
    verifiedMediaSubmissionsCount,
    rubricDimensions,
    studentDeclaredPractice: {
      logsCount: studentLogs.length,
      totalMinutes: studentLogs.reduce((s, l) => s + l.durationMinutes, 0),
      lastPracticeDate: studentLogs[0]?.practiceDate ?? null,
      isAdvisoryOnly: true,
    },
  };

  // 6. Determine overall risk classification (advisory only)
  const hasAnyAcademicEvidence =
    published.length > 0 ||
    studentAttendance.length > 0 ||
    overdueAssessments.length > 0 ||
    evaluatedCompetenciesCount > 0;

  let riskLevel: AcademicRiskLevel;
  if (!hasAnyAcademicEvidence) {
    riskLevel = "insufficient_data";
  } else {
    const highCount = signals.filter((s) => s.severity === "high").length;
    const moderateCount = signals.filter((s) => s.severity === "moderate").length;
    if (highCount >= 1 || moderateCount >= 2) {
      riskLevel = "high";
    } else if (moderateCount >= 1) {
      riskLevel = "moderate";
    } else {
      riskLevel = "low";
    }
  }

  return {
    studentId: params.studentId,
    riskLevel,
    advisoryOnly: true,
    automaticSanctionsAllowed: false,
    signals,
    metrics: {
      publishedResultsCount: published.length,
      publishedAveragePercentage,
      recentTrendDeltaPct,
      attendanceRecordsCount: studentAttendance.length,
      attendanceRatePct,
      consecutiveUnexcusedAbsences,
      overdueAssessmentsCount: overdueAssessments.length,
      evaluatedCompetenciesCount,
      belowTargetCompetenciesCount,
      unevaluatedCompetenciesCount,
    },
    practicalProfile,
    competencyEvolution,
    recommendations,
  };
}
