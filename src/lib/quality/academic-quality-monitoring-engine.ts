import type {
  AcademicPeriodDocument,
  CompetencyDocument,
  UnitDocument,
} from "@/lib/db/academic-models";
import type {
  AcademicProgressionRequestDocument,
  AssessmentDocument,
  AssessmentResultDocument,
  AssessmentType,
} from "@/lib/db/assessment-models";
import type { ClassSessionDocument } from "@/lib/db/operations-models";
import type { EnrollmentDocument } from "@/lib/db/models";
import type { CertificateDocument } from "@/lib/db/certificates-models";
import {
  DEFAULT_ACADEMIC_QUALITY_POLICY,
  type AcademicQualityPolicyDocument,
} from "@/lib/db/academic-quality-models";
import { roundScore } from "@/lib/assessments/grading-engine";

// =============================================================================
// Phase 16.1 — Institutional Academic Quality Monitoring Pure Domain Engine
// =============================================================================

// -----------------------------------------------------------------------------
// 1. Teacher Evaluation Consistency (Strictly Equivalent Contexts Only)
// -----------------------------------------------------------------------------

export interface TeacherConsistencyRow {
  contextKey: string;
  programId: string;
  academicLevelId: string;
  subjectId: string;
  assessmentType: AssessmentType;
  teacherId: string;
  sampleSize: number;
  insufficientSampleSize: boolean;
  meanPercentage: number;
  medianPercentage: number;
  passRatePct: number;
  avgPublicationTurnaroundHours: number | null;
  cohortContextMeanPct: number | null;
  deltaFromCohortMeanPct: number | null;
  /** Strictly suppressed whenever sampleSize < policy.minSampleSizeForConsistency. */
  varianceAlert: boolean;
  rubricCriterionAverages: Record<string, number>;
}

function computeMedian(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) / 2
    : sorted[mid];
}

/**
 * Compares teacher grading consistency strictly within equivalent
 * (programId, academicLevelId, subjectId, assessmentType) contexts.
 *
 * Safeguards:
 * - Never compares unrelated disciplines or different assessment types.
 * - Always exposes `sampleSize`.
 * - Suppresses `varianceAlert` whenever `sampleSize < policy.minSampleSizeForConsistency`
 *   or when fewer than 2 teachers with sufficient samples exist in the same context.
 */
export function computeTeacherEvaluationConsistency(params: {
  assessments: AssessmentDocument[];
  publishedResults: AssessmentResultDocument[];
  policy?: AcademicQualityPolicyDocument;
}): TeacherConsistencyRow[] {
  const policy = params.policy ?? DEFAULT_ACADEMIC_QUALITY_POLICY;
  const assessmentById = new Map(params.assessments.map((a) => [a.id, a]));

  // Group strictly by equivalent (program, level, subject, assessmentType)
  const contextBuckets = new Map<
    string,
    {
      programId: string;
      academicLevelId: string;
      subjectId: string;
      assessmentType: AssessmentType;
      byTeacher: Map<string, AssessmentResultDocument[]>;
    }
  >();

  for (const r of params.publishedResults) {
    if (r.status !== "published") continue;
    const assessment = assessmentById.get(r.assessmentId);
    if (!assessment) continue;

    const contextKey = `${r.programId}::${r.academicLevelId}::${r.subjectId}::${assessment.assessmentType}`;
    let bucket = contextBuckets.get(contextKey);
    if (!bucket) {
      bucket = {
        programId: r.programId,
        academicLevelId: r.academicLevelId,
        subjectId: r.subjectId,
        assessmentType: assessment.assessmentType,
        byTeacher: new Map(),
      };
      contextBuckets.set(contextKey, bucket);
    }

    const tList = bucket.byTeacher.get(r.teacherId) ?? [];
    tList.push(r);
    bucket.byTeacher.set(r.teacherId, tList);
  }

  const rows: TeacherConsistencyRow[] = [];

  for (const [contextKey, bucket] of contextBuckets.entries()) {
    // Compute context cohort mean across teachers who meet minimum sample size
    const eligibleTeacherScores: number[] = [];
    let eligibleTeachersCount = 0;

    for (const tResults of bucket.byTeacher.values()) {
      if (tResults.length >= policy.minSampleSizeForConsistency) {
        eligibleTeachersCount += 1;
        for (const r of tResults) eligibleTeacherScores.push(r.percentageScore);
      }
    }

    const cohortContextMeanPct =
      eligibleTeachersCount >= 2 && eligibleTeacherScores.length > 0
        ? roundScore(
            eligibleTeacherScores.reduce((a, b) => a + b, 0) /
              eligibleTeacherScores.length,
            1
          )
        : null;

    for (const [teacherId, tResults] of bucket.byTeacher.entries()) {
      const sampleSize = tResults.length;
      const insufficientSampleSize =
        sampleSize < policy.minSampleSizeForConsistency;
      const scores = tResults.map((r) => r.percentageScore);
      const meanPercentage = roundScore(
        scores.reduce((a, b) => a + b, 0) / sampleSize,
        1
      );
      const medianPercentage = roundScore(computeMedian(scores), 1);
      const passedCount = tResults.filter((r) => r.passed).length;
      const passRatePct = roundScore((passedCount / sampleSize) * 100, 1);

      // Publication turnaround (evaluatedAt -> publishedAt)
      const turnaroundHours: number[] = [];
      for (const r of tResults) {
        if (r.evaluatedAt && r.publishedAt) {
          const ms =
            new Date(r.publishedAt).getTime() - new Date(r.evaluatedAt).getTime();
          if (Number.isFinite(ms) && ms >= 0) {
            turnaroundHours.push(ms / (1000 * 60 * 60));
          }
        }
      }
      const avgPublicationTurnaroundHours =
        turnaroundHours.length > 0
          ? roundScore(
              turnaroundHours.reduce((a, b) => a + b, 0) /
                turnaroundHours.length,
              1
            )
          : null;

      // Practical rubric criterion averages
      const critSums = new Map<string, { sum: number; count: number }>();
      for (const r of tResults) {
        for (const rs of r.rubricScores) {
          const cur = critSums.get(rs.criterionId) ?? { sum: 0, count: 0 };
          cur.sum += rs.pointsAwarded;
          cur.count += 1;
          critSums.set(rs.criterionId, cur);
        }
      }
      const rubricCriterionAverages: Record<string, number> = {};
      for (const [cid, v] of critSums.entries()) {
        rubricCriterionAverages[cid] = roundScore(v.sum / v.count, 1);
      }

      const deltaFromCohortMeanPct =
        !insufficientSampleSize && cohortContextMeanPct !== null
          ? roundScore(meanPercentage - cohortContextMeanPct, 1)
          : null;

      const varianceAlert =
        !insufficientSampleSize &&
        deltaFromCohortMeanPct !== null &&
        Math.abs(deltaFromCohortMeanPct) >=
          policy.evaluationVarianceAlertDeltaPct;

      rows.push({
        contextKey,
        programId: bucket.programId,
        academicLevelId: bucket.academicLevelId,
        subjectId: bucket.subjectId,
        assessmentType: bucket.assessmentType,
        teacherId,
        sampleSize,
        insufficientSampleSize,
        meanPercentage,
        medianPercentage,
        passRatePct,
        avgPublicationTurnaroundHours,
        cohortContextMeanPct,
        deltaFromCohortMeanPct,
        varianceAlert,
        rubricCriterionAverages,
      });
    }
  }

  return rows.sort((a, b) => a.contextKey.localeCompare(b.contextKey));
}

// -----------------------------------------------------------------------------
// 2. Curriculum Coverage Classification
// -----------------------------------------------------------------------------

export type CoverageStatus =
  | "insufficient_data"
  | "not_taught"
  | "taught_not_assessed"
  | "assessed_and_completed";

export interface CurriculumUnitCoverageItem {
  unitId: string;
  curriculumId: string;
  subjectId: string;
  title: string;
  executedSessionsCount: number;
  publishedAssessmentsCount: number;
  status: CoverageStatus;
}

export interface CompetencyCoverageItem {
  competencyId: string;
  programId: string;
  academicLevelId: string;
  title: string;
  publishedAssessmentsCount: number;
  status: CoverageStatus;
}

export interface CurriculumCoverageReport {
  units: CurriculumUnitCoverageItem[];
  competencies: CompetencyCoverageItem[];
  summary: {
    totalUnits: number;
    assessedAndCompletedUnits: number;
    taughtNotAssessedUnits: number;
    notTaughtUnits: number;
    insufficientDataUnits: number;
    totalCompetencies: number;
    assessedCompetencies: number;
  };
}

/**
 * Classifies curriculum units and competencies against real executed class sessions
 * and published assessments.
 * Distinguishes: `not_taught`, `taught_not_assessed`, `assessed_and_completed`,
 * and `insufficient_data`.
 */
export function computeCurriculumCoverage(params: {
  units: UnitDocument[];
  competencies: CompetencyDocument[];
  sessions: ClassSessionDocument[];
  assessments: AssessmentDocument[];
}): CurriculumCoverageReport {
  const executedSessions = params.sessions.filter(
    (s) =>
      s.status === "completed" ||
      s.deliveryStatus === "completed" ||
      s.deliveryStatus === "partial"
  );
  const publishedAssessments = params.assessments.filter(
    (a) => a.status !== "draft" && a.status !== "archived"
  );

  const hasAnyOperationalEvidence =
    executedSessions.length > 0 || publishedAssessments.length > 0;

  const units: CurriculumUnitCoverageItem[] = params.units.map((u) => {
    if (!hasAnyOperationalEvidence) {
      return {
        unitId: u.id,
        curriculumId: u.curriculumId,
        subjectId: u.subjectId,
        title: u.title,
        executedSessionsCount: 0,
        publishedAssessmentsCount: 0,
        status: "insufficient_data",
      };
    }

    const matchingSessions = executedSessions.filter(
      (s) =>
        s.curriculumId === u.curriculumId &&
        (s.contentCovered.toLowerCase().includes(u.title.toLowerCase()) ||
          Boolean(s.lessonId))
    );
    const matchingAssessments = publishedAssessments.filter(
      (a) => a.unitId === u.id || (a.unitId === null && a.subjectId === u.subjectId)
    );

    let status: CoverageStatus;
    if (matchingSessions.length === 0 && matchingAssessments.length === 0) {
      status = "not_taught";
    } else if (matchingAssessments.length === 0) {
      status = "taught_not_assessed";
    } else {
      status = "assessed_and_completed";
    }

    return {
      unitId: u.id,
      curriculumId: u.curriculumId,
      subjectId: u.subjectId,
      title: u.title,
      executedSessionsCount: matchingSessions.length,
      publishedAssessmentsCount: matchingAssessments.length,
      status,
    };
  });

  const activeCompetencies = params.competencies.filter(
    (c) => c.status === "active"
  );

  const competencies: CompetencyCoverageItem[] = activeCompetencies.map((c) => {
    if (!hasAnyOperationalEvidence) {
      return {
        competencyId: c.id,
        programId: c.programId,
        academicLevelId: c.academicLevelId,
        title: c.title,
        publishedAssessmentsCount: 0,
        status: "insufficient_data",
      };
    }

    const linkedAssessments = publishedAssessments.filter((a) =>
      a.competencyIds.includes(c.id)
    );
    const programSessions = executedSessions.filter(
      (s) => s.programId === c.programId
    );

    let status: CoverageStatus;
    if (linkedAssessments.length > 0) {
      status = "assessed_and_completed";
    } else if (programSessions.length > 0) {
      status = "taught_not_assessed";
    } else {
      status = "not_taught";
    }

    return {
      competencyId: c.id,
      programId: c.programId,
      academicLevelId: c.academicLevelId,
      title: c.title,
      publishedAssessmentsCount: linkedAssessments.length,
      status,
    };
  });

  return {
    units,
    competencies,
    summary: {
      totalUnits: units.length,
      assessedAndCompletedUnits: units.filter(
        (u) => u.status === "assessed_and_completed"
      ).length,
      taughtNotAssessedUnits: units.filter(
        (u) => u.status === "taught_not_assessed"
      ).length,
      notTaughtUnits: units.filter((u) => u.status === "not_taught").length,
      insufficientDataUnits: units.filter(
        (u) => u.status === "insufficient_data"
      ).length,
      totalCompetencies: competencies.length,
      assessedCompetencies: competencies.filter(
        (c) => c.status === "assessed_and_completed"
      ).length,
    },
  };
}

// -----------------------------------------------------------------------------
// 3. Institutional Progression & Comparable-Period Retention
// -----------------------------------------------------------------------------

export interface RetentionComparisonReport {
  status: "calculated" | "insufficient_data";
  baselinePeriodId: string | null;
  comparisonPeriodId: string | null;
  baselineActiveStudentsCount: number;
  retainedInComparisonCount: number;
  /** Students who graduated or completed their program (positive outcome, NOT attrition). */
  completedOrGraduatedCount: number;
  /** Students with paused / pending / incomplete records (NEVER misclassified as abandoned). */
  pausedOrPendingExcludedCount: number;
  /** Only explicitly withdrawn/cancelled enrollments count as attrition. */
  explicitlyWithdrawnCount: number;
  retentionRatePct: number | null;
}

export interface InstitutionalProgressionReport {
  retention: RetentionComparisonReport;
  progressionRequests: {
    total: number;
    underReview: number;
    approved: number;
    rejected: number;
    approvalRateOverDecidedPct: number | null;
  };
  institutionalCertificates: {
    /** Strictly Renacer Music Academy institutional credentials (never external accreditation). */
    totalIssuedActive: number;
    revokedCount: number;
    byProgram: Record<string, number>;
    byCategory: Record<string, number>;
  };
}

/**
 * Computes institutional progression, certificate issuance, and comparable-period retention.
 *
 * Safeguards:
 * - Requires at least 2 comparable academic periods with real baseline enrollment cohorts.
 * - NEVER classifies a student as abandoned/dropped due to paused, pending, or incomplete records.
 */
export function computeInstitutionalProgressionAndRetention(params: {
  academicPeriods: AcademicPeriodDocument[];
  enrollments: EnrollmentDocument[];
  progressionRequests: AcademicProgressionRequestDocument[];
  certificates: CertificateDocument[];
}): InstitutionalProgressionReport {
  // 1. Comparable-period retention (chronological completed/active periods)
  const comparablePeriods = params.academicPeriods
    .filter((p) => p.status === "completed" || p.status === "active")
    .sort((a, b) => a.startDate.localeCompare(b.startDate));

  let retention: RetentionComparisonReport = {
    status: "insufficient_data",
    baselinePeriodId: null,
    comparisonPeriodId: null,
    baselineActiveStudentsCount: 0,
    retainedInComparisonCount: 0,
    completedOrGraduatedCount: 0,
    pausedOrPendingExcludedCount: 0,
    explicitlyWithdrawnCount: 0,
    retentionRatePct: null,
  };

  if (comparablePeriods.length >= 2) {
    const baseline = comparablePeriods[comparablePeriods.length - 2];
    const comparison = comparablePeriods[comparablePeriods.length - 1];

    const baselineEnrollments = params.enrollments.filter(
      (e) =>
        e.academicPeriodId === baseline.id &&
        (e.enrollmentStatus === "active" || e.enrollmentStatus === "completed")
    );
    const baselineStudentIds = new Set(baselineEnrollments.map((e) => e.studentId));

    if (baselineStudentIds.size > 0) {
      const comparisonByStudent = new Map<string, EnrollmentDocument[]>();
      for (const e of params.enrollments) {
        if (e.academicPeriodId === comparison.id) {
          const arr = comparisonByStudent.get(e.studentId) ?? [];
          arr.push(e);
          comparisonByStudent.set(e.studentId, arr);
        }
      }

      let retained = 0;
      let completedOrGraduated = 0;
      let pausedOrPending = 0;
      let explicitlyWithdrawn = 0;

      for (const sid of baselineStudentIds) {
        const compEnr = comparisonByStudent.get(sid) ?? [];
        const baseEnr = baselineEnrollments.filter((e) => e.studentId === sid);

        if (compEnr.some((e) => e.enrollmentStatus === "active" || e.enrollmentStatus === "completed")) {
          retained += 1;
        } else if (baseEnr.every((e) => e.enrollmentStatus === "completed")) {
          completedOrGraduated += 1;
        } else if (
          compEnr.some((e) => e.enrollmentStatus === "withdrawn") ||
          baseEnr.some((e) => e.enrollmentStatus === "withdrawn")
        ) {
          explicitlyWithdrawn += 1;
        } else {
          // Pending, suspended, or no administrative record yet -> NEVER classified as abandoned
          pausedOrPending += 1;
        }
      }

      const eligibleForRetentionDenominator =
        baselineStudentIds.size - completedOrGraduated - pausedOrPending;

      retention = {
        status: eligibleForRetentionDenominator > 0 ? "calculated" : "insufficient_data",
        baselinePeriodId: baseline.id,
        comparisonPeriodId: comparison.id,
        baselineActiveStudentsCount: baselineStudentIds.size,
        retainedInComparisonCount: retained,
        completedOrGraduatedCount: completedOrGraduated,
        pausedOrPendingExcludedCount: pausedOrPending,
        explicitlyWithdrawnCount: explicitlyWithdrawn,
        retentionRatePct:
          eligibleForRetentionDenominator > 0
            ? roundScore((retained / eligibleForRetentionDenominator) * 100, 1)
            : null,
      };
    }
  }

  // 2. Academic progression requests summary
  const underReview = params.progressionRequests.filter(
    (p) => p.status === "under_review"
  ).length;
  const approved = params.progressionRequests.filter(
    (p) => p.status === "approved"
  ).length;
  const rejected = params.progressionRequests.filter(
    (p) => p.status === "rejected"
  ).length;
  const decided = approved + rejected;

  // 3. Institutional certificates summary (Renacer Music Academy credentials only)
  const activeCerts = params.certificates.filter((c) => c.status === "valid");
  const revokedCount = params.certificates.filter(
    (c) => c.status === "revoked"
  ).length;
  const byProgram: Record<string, number> = {};
  const byCategory: Record<string, number> = {};
  for (const c of activeCerts) {
    const pid = c.snapshot.programId || "institutional";
    byProgram[pid] = (byProgram[pid] ?? 0) + 1;
    byCategory[c.credentialCategory] =
      (byCategory[c.credentialCategory] ?? 0) + 1;
  }

  return {
    retention,
    progressionRequests: {
      total: params.progressionRequests.length,
      underReview,
      approved,
      rejected,
      approvalRateOverDecidedPct:
        decided > 0 ? roundScore((approved / decided) * 100, 1) : null,
    },
    institutionalCertificates: {
      totalIssuedActive: activeCerts.length,
      revokedCount,
      byProgram,
      byCategory,
    },
  };
}
