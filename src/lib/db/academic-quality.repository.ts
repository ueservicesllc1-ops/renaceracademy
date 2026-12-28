import { getAdminDb } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { nowTimestamp, toIsoString } from "@/lib/firebase/timestamps";
import { DomainError } from "@/lib/db/errors";
import type { UserRole } from "@/lib/auth/roles";
import {
  OFFICIAL_ACADEMIC_LEVEL_IDS,
  type AcademicLevelId,
} from "@/lib/db/models";
import type { CompetencyDomainType } from "@/lib/db/academic-models";
import {
  DEFAULT_ACADEMIC_QUALITY_POLICY,
  updateAcademicQualityPolicySchema,
  type AcademicInterventionDocument,
  type AcademicQualityPolicyDocument,
  type GoalVerificationEntry,
  type InterventionStatus,
  type LearningGoalOrigin,
  type LearningGoalStatus,
  type RiskSignalCode,
  type StudentLearningGoalDocument,
} from "@/lib/db/academic-quality-models";
import {
  clampPaginationLimit,
  mergeAcademicQualityPolicy,
  projectLearningGoalForStaff,
  projectLearningGoalForStudentOrParent,
  projectPublishedFeedbackForStudent,
  type PartialAcademicQualityPolicyPatch,
  type StaffLearningGoalDTO,
  type StudentLearningGoalDTO,
} from "@/lib/quality/dto-projections";
import {
  evaluateStudentLearningOutcomes,
  identifyRecurringDifficultyAreas,
} from "@/lib/quality/learning-outcomes-engine";
import { computeStudentRiskAndDevelopment } from "@/lib/quality/student-risk-and-development-engine";
import {
  computeCurriculumCoverage,
  computeInstitutionalProgressionAndRetention,
  computeTeacherEvaluationConsistency,
} from "@/lib/quality/academic-quality-monitoring-engine";
import { writeAuditLog } from "./repositories/audit-logs.repository";
import { getStudentById } from "./repositories/students.repository";
import { listEnrollments } from "./repositories/enrollments.repository";
import { listCompetencies } from "./repositories/resources.repository";
import { listSubjects } from "./repositories/subjects.repository";
import { listUnits } from "./repositories/units-topics.repository";
import { listAcademicPeriods } from "./repositories/academic-periods.repository";
import {
  getGradingPolicy,
  listAssessmentResults,
  listAssessments,
  listSubmissions,
} from "./repositories/assessments.repository";
import {
  listCompetencyProgress,
  listProgressionRequests,
} from "./repositories/competencies-progress.repository";
import { listAttendance } from "./repositories/attendance.repository";
import {
  listClassAssignments,
  listClassGroups,
} from "./repositories/classes.repository";
import { listClassSessions } from "./repositories/sessions.repository";
import { listPracticeLogs } from "./repositories/academic-operations.repository";
import { listCertificates } from "./repositories/certificates.repository";

// =============================================================================
// Phase 16.2 — Academic Quality Server-Only Repository (Firebase Admin SDK)
// =============================================================================

const QUALITY_POLICY_DOC_ID = "academicQualityPolicy";

function mapPolicyDoc(
  d: Record<string, unknown>
): AcademicQualityPolicyDocument {
  return {
    id: QUALITY_POLICY_DOC_ID,
    passingGradeFallback:
      typeof d.passingGradeFallback === "number"
        ? d.passingGradeFallback
        : DEFAULT_ACADEMIC_QUALITY_POLICY.passingGradeFallback,
    gradeDeclineAlertDeltaPct:
      typeof d.gradeDeclineAlertDeltaPct === "number"
        ? d.gradeDeclineAlertDeltaPct
        : DEFAULT_ACADEMIC_QUALITY_POLICY.gradeDeclineAlertDeltaPct,
    attendanceWarningThresholdPct:
      typeof d.attendanceWarningThresholdPct === "number"
        ? d.attendanceWarningThresholdPct
        : DEFAULT_ACADEMIC_QUALITY_POLICY.attendanceWarningThresholdPct,
    attendanceHighRiskThresholdPct:
      typeof d.attendanceHighRiskThresholdPct === "number"
        ? d.attendanceHighRiskThresholdPct
        : DEFAULT_ACADEMIC_QUALITY_POLICY.attendanceHighRiskThresholdPct,
    consecutiveAbsencesRiskThreshold:
      typeof d.consecutiveAbsencesRiskThreshold === "number"
        ? d.consecutiveAbsencesRiskThreshold
        : DEFAULT_ACADEMIC_QUALITY_POLICY.consecutiveAbsencesRiskThreshold,
    overdueAssignmentsRiskThreshold:
      typeof d.overdueAssignmentsRiskThreshold === "number"
        ? d.overdueAssignmentsRiskThreshold
        : DEFAULT_ACADEMIC_QUALITY_POLICY.overdueAssignmentsRiskThreshold,
    minSampleSizeForConsistency:
      typeof d.minSampleSizeForConsistency === "number"
        ? d.minSampleSizeForConsistency
        : DEFAULT_ACADEMIC_QUALITY_POLICY.minSampleSizeForConsistency,
    evaluationVarianceAlertDeltaPct:
      typeof d.evaluationVarianceAlertDeltaPct === "number"
        ? d.evaluationVarianceAlertDeltaPct
        : DEFAULT_ACADEMIC_QUALITY_POLICY.evaluationVarianceAlertDeltaPct,
    recurringDifficultyThresholdPct:
      typeof d.recurringDifficultyThresholdPct === "number"
        ? d.recurringDifficultyThresholdPct
        : DEFAULT_ACADEMIC_QUALITY_POLICY.recurringDifficultyThresholdPct,
    updatedAt: toIsoString(d.updatedAt) ?? "",
    updatedByUid: typeof d.updatedByUid === "string" ? d.updatedByUid : null,
  };
}

function mapLearningGoal(
  id: string,
  d: Record<string, unknown>
): StudentLearningGoalDocument {
  const rawHistory = Array.isArray(d.verificationHistory)
    ? (d.verificationHistory as GoalVerificationEntry[])
    : [];
  return {
    id,
    studentId: String(d.studentId ?? ""),
    programId: String(d.programId ?? ""),
    academicLevelId: (d.academicLevelId as AcademicLevelId) ?? "initiation",
    subjectId: typeof d.subjectId === "string" ? d.subjectId : null,
    competencyId: typeof d.competencyId === "string" ? d.competencyId : null,
    domainType: (d.domainType as CompetencyDomainType) ?? "integrated",
    origin: (d.origin as LearningGoalOrigin) ?? "student_personal",
    title: String(d.title ?? ""),
    description: String(d.description ?? ""),
    targetDate: typeof d.targetDate === "string" ? d.targetDate : null,
    status: (d.status as LearningGoalStatus) ?? "active",
    publicGuidance: String(d.publicGuidance ?? ""),
    createdByUid: String(d.createdByUid ?? ""),
    createdByRole: String(d.createdByRole ?? "student"),
    verifiedByUid: typeof d.verifiedByUid === "string" ? d.verifiedByUid : null,
    verifiedAt: toIsoString(d.verifiedAt),
    verificationHistory: rawHistory,
    achievedAt: toIsoString(d.achievedAt),
    createdAt: toIsoString(d.createdAt) ?? "",
    updatedAt: toIsoString(d.updatedAt) ?? "",
  };
}

function mapIntervention(
  id: string,
  d: Record<string, unknown>
): AcademicInterventionDocument {
  return {
    id,
    studentId: String(d.studentId ?? ""),
    programId: String(d.programId ?? ""),
    academicLevelId: (d.academicLevelId as AcademicLevelId) ?? "initiation",
    classGroupId: typeof d.classGroupId === "string" ? d.classGroupId : null,
    riskLevelAtOpen:
      d.riskLevelAtOpen === "high" ? "high" : "moderate",
    triggerSignals: Array.isArray(d.triggerSignals)
      ? (d.triggerSignals as RiskSignalCode[])
      : [],
    actionPlan: String(d.actionPlan ?? ""),
    assignedToUid: String(d.assignedToUid ?? ""),
    followUpDate: typeof d.followUpDate === "string" ? d.followUpDate : null,
    status: (d.status as InterventionStatus) ?? "open",
    outcomeSummary: String(d.outcomeSummary ?? ""),
    internalNotes: String(d.internalNotes ?? ""),
    openedByUid: String(d.openedByUid ?? ""),
    resolvedByUid: typeof d.resolvedByUid === "string" ? d.resolvedByUid : null,
    resolvedAt: toIsoString(d.resolvedAt),
    createdAt: toIsoString(d.createdAt) ?? "",
    updatedAt: toIsoString(d.updatedAt) ?? "",
  };
}

// -----------------------------------------------------------------------------
// 1. Academic Quality Policy (Never silently persists defaults)
// -----------------------------------------------------------------------------

export async function getAcademicQualityPolicy(): Promise<{
  policy: AcademicQualityPolicyDocument;
  isDefault: boolean;
}> {
  const db = getAdminDb();
  const snap = await db
    .collection(COLLECTIONS.institutionConfig)
    .doc(QUALITY_POLICY_DOC_ID)
    .get();

  if (!snap.exists) {
    return {
      policy: { ...DEFAULT_ACADEMIC_QUALITY_POLICY },
      isDefault: true,
    };
  }

  return {
    policy: mapPolicyDoc(snap.data() ?? {}),
    isDefault: false,
  };
}

export async function updateAcademicQualityPolicyAuthorized(params: {
  patch: PartialAcademicQualityPolicyPatch;
  actorUid: string;
  actorRole: UserRole;
}): Promise<AcademicQualityPolicyDocument> {
  const db = getAdminDb();
  const ref = db
    .collection(COLLECTIONS.institutionConfig)
    .doc(QUALITY_POLICY_DOC_ID);

  const saved = await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const current = snap.exists
      ? mapPolicyDoc(snap.data() ?? {})
      : { ...DEFAULT_ACADEMIC_QUALITY_POLICY };

    const merged = mergeAcademicQualityPolicy(current, params.patch);
    const validated = updateAcademicQualityPolicySchema.safeParse(merged);
    if (!validated.success) {
      throw new DomainError(
        "INVALID_QUALITY_POLICY",
        validated.error.issues[0]?.message ?? "Invalid academic quality policy",
        400
      );
    }

    const now = nowTimestamp();
    tx.set(ref, {
      ...validated.data,
      updatedAt: now,
      updatedByUid: params.actorUid,
    });

    return {
      id: "academicQualityPolicy" as const,
      ...validated.data,
      updatedAt: now.toDate().toISOString(),
      updatedByUid: params.actorUid,
    };
  });

  await writeAuditLog({
    action: "academic_quality_policy.updated",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.institutionConfig,
    targetId: QUALITY_POLICY_DOC_ID,
    summary: "Updated institutional academic quality policy thresholds",
    metadata: {
      updatedFields: Object.keys(params.patch),
    },
  });

  return saved;
}

// -----------------------------------------------------------------------------
// 2. Student Learning Goals Repository (Bounded Queries & Verification History)
// -----------------------------------------------------------------------------

export async function getStudentLearningGoalById(
  goalId: string
): Promise<StudentLearningGoalDocument | null> {
  const db = getAdminDb();
  const snap = await db
    .collection(COLLECTIONS.studentLearningGoals)
    .doc(goalId)
    .get();
  if (!snap.exists) return null;
  return mapLearningGoal(snap.id, snap.data() ?? {});
}

export async function listStudentLearningGoals(filters: {
  studentId?: string;
  studentIds?: string[];
  status?: LearningGoalStatus;
  programId?: string;
  limit?: number;
}): Promise<StudentLearningGoalDocument[]> {
  const db = getAdminDb();
  const maxItems = clampPaginationLimit(filters.limit, 50, 100);
  let q: FirebaseFirestore.Query = db.collection(
    COLLECTIONS.studentLearningGoals
  );

  if (filters.studentId) {
    q = q.where("studentId", "==", filters.studentId);
  }
  if (filters.status) {
    q = q.where("status", "==", filters.status);
  }

  const snap = await q.limit(maxItems * 2).get();
  let items = snap.docs.map((doc) => mapLearningGoal(doc.id, doc.data()));

  if (filters.studentIds && filters.studentIds.length > 0) {
    const allowed = new Set(filters.studentIds);
    items = items.filter((g) => allowed.has(g.studentId));
  }
  if (filters.programId) {
    items = items.filter((g) => g.programId === filters.programId);
  }

  return items
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, maxItems);
}

export async function createStudentLearningGoalAuthorized(params: {
  studentId: string;
  programId: string;
  academicLevelId: AcademicLevelId;
  subjectId: string | null;
  competencyId: string | null;
  domainType: CompetencyDomainType;
  origin: LearningGoalOrigin;
  title: string;
  description: string;
  targetDate: string | null;
  publicGuidance: string;
  actorUid: string;
  actorRole: UserRole;
}): Promise<StudentLearningGoalDocument> {
  const db = getAdminDb();
  const ref = db.collection(COLLECTIONS.studentLearningGoals).doc();
  const now = nowTimestamp();

  await ref.set({
    studentId: params.studentId,
    programId: params.programId,
    academicLevelId: params.academicLevelId,
    subjectId: params.subjectId,
    competencyId: params.competencyId,
    domainType: params.domainType,
    origin: params.origin,
    title: params.title,
    description: params.description,
    targetDate: params.targetDate,
    status: "active",
    publicGuidance: params.publicGuidance,
    createdByUid: params.actorUid,
    createdByRole: params.actorRole,
    verifiedByUid: null,
    verifiedAt: null,
    verificationHistory: [],
    achievedAt: null,
    createdAt: now,
    updatedAt: now,
  });

  await writeAuditLog({
    action: "learning_goal.created",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.studentLearningGoals,
    targetId: ref.id,
    summary: `Created ${params.origin} learning goal for student ${params.studentId}`,
    metadata: {
      studentId: params.studentId,
      origin: params.origin,
      programId: params.programId,
      competencyId: params.competencyId,
    },
  });

  const saved = await ref.get();
  return mapLearningGoal(saved.id, saved.data() ?? {});
}

export async function updateStudentLearningGoalAuthorized(params: {
  goalId: string;
  patch: {
    title?: string;
    description?: string;
    targetDate?: string | null;
    status?: LearningGoalStatus;
    publicGuidance?: string;
    verificationNotes?: string;
  };
  actorUid: string;
  actorRole: UserRole;
  isStaffVerification: boolean;
}): Promise<StudentLearningGoalDocument> {
  const db = getAdminDb();
  const ref = db
    .collection(COLLECTIONS.studentLearningGoals)
    .doc(params.goalId);

  const existing = await getStudentLearningGoalById(params.goalId);
  if (!existing) {
    throw new DomainError("GOAL_NOT_FOUND", "Learning goal not found", 404);
  }

  const now = nowTimestamp();
  const nowIso = now.toDate().toISOString();
  const updateData: Record<string, unknown> = { updatedAt: now };

  if (params.patch.title !== undefined) updateData.title = params.patch.title;
  if (params.patch.description !== undefined)
    updateData.description = params.patch.description;
  if (params.patch.targetDate !== undefined)
    updateData.targetDate = params.patch.targetDate;
  if (params.isStaffVerification && params.patch.publicGuidance !== undefined) {
    updateData.publicGuidance = params.patch.publicGuidance;
  }

  let verifiedNow = false;
  if (params.patch.status !== undefined) {
    updateData.status = params.patch.status;
    if (params.patch.status === "achieved" && params.isStaffVerification) {
      verifiedNow = true;
      updateData.verifiedByUid = params.actorUid;
      updateData.verifiedAt = now;
      updateData.achievedAt = now;
      const entry: GoalVerificationEntry = {
        verifiedByUid: params.actorUid,
        verifiedByRole: params.actorRole,
        verifiedAt: nowIso,
        previousStatus: existing.status,
        newStatus: "achieved",
        verificationNotes: params.patch.verificationNotes ?? "",
      };
      updateData.verificationHistory = [...existing.verificationHistory, entry];
    }
  }

  await ref.update(updateData);

  await writeAuditLog({
    action: verifiedNow ? "learning_goal.verified" : "learning_goal.updated",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.studentLearningGoals,
    targetId: existing.id,
    summary: verifiedNow
      ? `Verified achievement of learning goal for student ${existing.studentId}`
      : `Updated learning goal for student ${existing.studentId}`,
    metadata: {
      studentId: existing.studentId,
      previousStatus: existing.status,
      newStatus: params.patch.status ?? existing.status,
    },
  });

  return (await getStudentLearningGoalById(existing.id))!;
}

// -----------------------------------------------------------------------------
// 3. Academic Interventions Repository (Confidential Notes Never Audited)
// -----------------------------------------------------------------------------

export async function getAcademicInterventionById(
  interventionId: string
): Promise<AcademicInterventionDocument | null> {
  const db = getAdminDb();
  const snap = await db
    .collection(COLLECTIONS.academicInterventions)
    .doc(interventionId)
    .get();
  if (!snap.exists) return null;
  return mapIntervention(snap.id, snap.data() ?? {});
}

export async function listAcademicInterventions(filters: {
  studentId?: string;
  studentIds?: string[];
  status?: InterventionStatus;
  programId?: string;
  limit?: number;
}): Promise<AcademicInterventionDocument[]> {
  const db = getAdminDb();
  const maxItems = clampPaginationLimit(filters.limit, 50, 100);
  let q: FirebaseFirestore.Query = db.collection(
    COLLECTIONS.academicInterventions
  );

  if (filters.studentId) {
    q = q.where("studentId", "==", filters.studentId);
  }
  if (filters.status) {
    q = q.where("status", "==", filters.status);
  }
  if (filters.programId && !filters.studentId) {
    q = q.where("programId", "==", filters.programId);
  }

  const snap = await q.limit(maxItems * 2).get();
  let items = snap.docs.map((doc) => mapIntervention(doc.id, doc.data()));

  if (filters.studentIds && filters.studentIds.length > 0) {
    const allowed = new Set(filters.studentIds);
    items = items.filter((i) => allowed.has(i.studentId));
  }
  if (filters.programId) {
    items = items.filter((i) => i.programId === filters.programId);
  }

  return items
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, maxItems);
}

export async function createAcademicInterventionAuthorized(params: {
  studentId: string;
  programId: string;
  academicLevelId: AcademicLevelId;
  classGroupId: string | null;
  riskLevelAtOpen: "moderate" | "high";
  triggerSignals: RiskSignalCode[];
  actionPlan: string;
  assignedToUid: string;
  followUpDate: string | null;
  internalNotes: string;
  actorUid: string;
  actorRole: UserRole;
}): Promise<AcademicInterventionDocument> {
  const db = getAdminDb();
  const ref = db.collection(COLLECTIONS.academicInterventions).doc();
  const now = nowTimestamp();

  await ref.set({
    studentId: params.studentId,
    programId: params.programId,
    academicLevelId: params.academicLevelId,
    classGroupId: params.classGroupId,
    riskLevelAtOpen: params.riskLevelAtOpen,
    triggerSignals: params.triggerSignals,
    actionPlan: params.actionPlan,
    assignedToUid: params.assignedToUid,
    followUpDate: params.followUpDate,
    status: "open",
    outcomeSummary: "",
    internalNotes: params.internalNotes,
    openedByUid: params.actorUid,
    resolvedByUid: null,
    resolvedAt: null,
    createdAt: now,
    updatedAt: now,
  });

  // Never log confidential internalNotes in auditLogs
  await writeAuditLog({
    action: "intervention.opened",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.academicInterventions,
    targetId: ref.id,
    summary: `Opened academic intervention for student ${params.studentId}`,
    metadata: {
      studentId: params.studentId,
      programId: params.programId,
      riskLevelAtOpen: params.riskLevelAtOpen,
      assignedToUid: params.assignedToUid,
      triggerSignals: params.triggerSignals,
    },
  });

  const saved = await ref.get();
  return mapIntervention(saved.id, saved.data() ?? {});
}

export async function updateAcademicInterventionAuthorized(params: {
  interventionId: string;
  patch: {
    actionPlan?: string;
    assignedToUid?: string;
    followUpDate?: string | null;
    status?: InterventionStatus;
    outcomeSummary?: string;
    internalNotes?: string;
  };
  actorUid: string;
  actorRole: UserRole;
}): Promise<AcademicInterventionDocument> {
  const db = getAdminDb();
  const ref = db
    .collection(COLLECTIONS.academicInterventions)
    .doc(params.interventionId);

  const existing = await getAcademicInterventionById(params.interventionId);
  if (!existing) {
    throw new DomainError(
      "INTERVENTION_NOT_FOUND",
      "Academic intervention not found",
      404
    );
  }

  const now = nowTimestamp();
  const updateData: Record<string, unknown> = { updatedAt: now };

  if (params.patch.actionPlan !== undefined)
    updateData.actionPlan = params.patch.actionPlan;
  if (params.patch.assignedToUid !== undefined)
    updateData.assignedToUid = params.patch.assignedToUid;
  if (params.patch.followUpDate !== undefined)
    updateData.followUpDate = params.patch.followUpDate;
  if (params.patch.outcomeSummary !== undefined)
    updateData.outcomeSummary = params.patch.outcomeSummary;
  if (params.patch.internalNotes !== undefined)
    updateData.internalNotes = params.patch.internalNotes;

  let isResolvedTransition = false;
  if (params.patch.status !== undefined) {
    updateData.status = params.patch.status;
    if (
      (params.patch.status === "resolved" || params.patch.status === "closed") &&
      existing.status !== "resolved" &&
      existing.status !== "closed"
    ) {
      isResolvedTransition = true;
      updateData.resolvedByUid = params.actorUid;
      updateData.resolvedAt = now;
    }
  }

  await ref.update(updateData);

  // Never log confidential internalNotes in auditLogs
  await writeAuditLog({
    action: isResolvedTransition
      ? "intervention.resolved"
      : "intervention.updated",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.academicInterventions,
    targetId: existing.id,
    summary: isResolvedTransition
      ? `Resolved academic intervention for student ${existing.studentId}`
      : `Updated academic intervention for student ${existing.studentId}`,
    metadata: {
      studentId: existing.studentId,
      previousStatus: existing.status,
      newStatus: params.patch.status ?? existing.status,
      assignedToUid: params.patch.assignedToUid ?? existing.assignedToUid,
    },
  });

  return (await getAcademicInterventionById(existing.id))!;
}

// -----------------------------------------------------------------------------
// 4. Server-Side Teacher Active Assignment Scope Verification
// -----------------------------------------------------------------------------

export async function resolveTeacherActiveScope(teacherUid: string): Promise<{
  classGroups: Awaited<ReturnType<typeof listClassGroups>>;
  classGroupIds: Set<string>;
  activeStudentIds: Set<string>;
  studentIdsByClass: Map<string, string[]>;
}> {
  const classGroups = await listClassGroups({ teacherId: teacherUid });
  const classGroupIds = new Set(classGroups.map((c) => c.id));

  const assignmentLists = await Promise.all(
    classGroups.map((c) =>
      listClassAssignments({ classGroupId: c.id, activeOnly: true })
    )
  );

  const activeStudentIds = new Set<string>();
  const studentIdsByClass = new Map<string, string[]>();

  for (let i = 0; i < classGroups.length; i++) {
    const cg = classGroups[i];
    const list = assignmentLists[i] ?? [];
    const sids = list.map((a) => a.studentId);
    studentIdsByClass.set(cg.id, sids);
    for (const sid of sids) activeStudentIds.add(sid);
  }

  return { classGroups, classGroupIds, activeStudentIds, studentIdsByClass };
}

// -----------------------------------------------------------------------------
// 5. Composed Academic Quality Payloads (Connected to Phase 16.1 Pure Engines)
// -----------------------------------------------------------------------------

export async function buildStudentAcademicDevelopmentPayload(
  studentUid: string
): Promise<{
  programId: string | null;
  academicLevelId: AcademicLevelId;
  learningOutcomes: ReturnType<typeof evaluateStudentLearningOutcomes>;
  development: Omit<
    ReturnType<typeof computeStudentRiskAndDevelopment>,
    "signals" | "riskLevel"
  >;
  publishedFeedback: ReturnType<typeof projectPublishedFeedbackForStudent>;
  pendingActivities: Array<{
    assessmentId: string;
    title: string;
    assessmentType: string;
    submissionDeadline: string | null;
    assessmentDate: string;
  }>;
  learningGoals: StudentLearningGoalDTO[];
}> {
  const [student, enrollmentsRes, gradingPolicy, qualityPolicyRes] =
    await Promise.all([
      getStudentById(studentUid),
      listEnrollments({ studentId: studentUid, limit: 20 }),
      getGradingPolicy(),
      getAcademicQualityPolicy(),
    ]);

  const activeEnrollment =
    enrollmentsRes.items.find((e) => e.enrollmentStatus === "active") ??
    enrollmentsRes.items[0] ??
    null;

  const programId =
    activeEnrollment?.programId ?? student?.academicProgramIds[0] ?? null;
  const academicLevelId: AcademicLevelId =
    activeEnrollment?.academicLevelId ??
    student?.currentAcademicLevel ??
    "initiation";

  const [
    competencies,
    competencyHistory,
    assessments,
    submissions,
    publishedResults,
    attendance,
    practiceLogs,
    rawGoals,
  ] = await Promise.all([
    programId
      ? listCompetencies({ programId, academicLevelId })
      : Promise.resolve([]),
    listCompetencyProgress({ studentId: studentUid, limit: 200 }),
    programId
      ? listAssessments({ programId, academicLevelId })
      : Promise.resolve([]),
    listSubmissions({ studentId: studentUid }),
    listAssessmentResults({ studentId: studentUid, status: "published" }),
    listAttendance({ studentId: studentUid }),
    listPracticeLogs({ studentId: studentUid }),
    listStudentLearningGoals({ studentId: studentUid, limit: 50 }),
  ]);

  const learningOutcomes = evaluateStudentLearningOutcomes({
    competencies,
    competencyHistory,
    assessments,
    publishedResults,
  });

  const fullDev = computeStudentRiskAndDevelopment({
    studentId: studentUid,
    assessments,
    submissions,
    publishedResults,
    attendance,
    competencies,
    competencyHistory,
    practiceLogs,
    gradingPolicy,
    qualityPolicy: qualityPolicyRes.policy,
  });

  // Omit internal risk classification & signals from student-facing payload
  const { signals: _s, riskLevel: _r, ...safeDevelopment } = fullDev;
  void _s;
  void _r;

  const publishedIds = new Set(publishedResults.map((r) => r.assessmentId));
  const submittedIds = new Set(
    submissions
      .filter((s) => s.status === "submitted" || s.status === "late" || s.status === "evaluated")
      .map((s) => s.assessmentId)
  );

  const pendingActivities = assessments
    .filter(
      (a) =>
        (a.status === "published" || a.status === "open") &&
        !publishedIds.has(a.id) &&
        !submittedIds.has(a.id)
    )
    .map((a) => ({
      assessmentId: a.id,
      title: a.title,
      assessmentType: a.assessmentType,
      submissionDeadline: a.submissionDeadline,
      assessmentDate: a.assessmentDate,
    }));

  return {
    programId,
    academicLevelId,
    learningOutcomes,
    development: safeDevelopment,
    publishedFeedback: projectPublishedFeedbackForStudent(publishedResults),
    pendingActivities,
    learningGoals: rawGoals.map(projectLearningGoalForStudentOrParent),
  };
}

export async function buildTeacherAcademicQualityPayload(params: {
  teacherUid: string;
  classGroupId?: string;
  limit?: number;
}): Promise<{
  assignedClasses: Array<{
    id: string;
    code: string;
    name: string;
    programId: string;
    academicLevelId: AcademicLevelId;
    studentCount: number;
  }>;
  students: Array<{
    studentId: string;
    fullName: string;
    classGroupId: string;
    programId: string;
    academicLevelId: AcademicLevelId;
    riskReport: ReturnType<typeof computeStudentRiskAndDevelopment>;
    learningOutcomes: ReturnType<typeof evaluateStudentLearningOutcomes>;
  }>;
  curriculumCoverage: ReturnType<typeof computeCurriculumCoverage>;
  learningGoals: StaffLearningGoalDTO[];
  evaluationHistorySummary: {
    totalPublished: number;
    practicalCount: number;
    theoreticalOrOtherCount: number;
  };
}> {
  const scope = await resolveTeacherActiveScope(params.teacherUid);

  if (params.classGroupId && !scope.classGroupIds.has(params.classGroupId)) {
    throw new DomainError(
      "CLASS_ACCESS_DENIED",
      "You are not assigned to the requested class group",
      403
    );
  }

  const targetClasses = params.classGroupId
    ? scope.classGroups.filter((c) => c.id === params.classGroupId)
    : scope.classGroups;

  const targetStudentIds = Array.from(
    new Set(
      targetClasses.flatMap((c) => scope.studentIdsByClass.get(c.id) ?? [])
    )
  ).slice(0, clampPaginationLimit(params.limit, 40, 100));

  const [gradingPolicy, qualityPolicyRes, sessionsRes, teacherAssessments, teacherResults] =
    await Promise.all([
      getGradingPolicy(),
      getAcademicQualityPolicy(),
      listClassSessions({ teacherId: params.teacherUid, limit: 150 }),
      listAssessments({ teacherId: params.teacherUid }),
      listAssessmentResults({ teacherId: params.teacherUid, status: "published" }),
    ]);

  const curriculumIds = Array.from(
    new Set(targetClasses.map((c) => c.curriculumId).filter(Boolean))
  );
  const programIds = Array.from(new Set(targetClasses.map((c) => c.programId)));

  const [unitsLists, compLists, rawGoals] = await Promise.all([
    Promise.all(curriculumIds.map((cid) => listUnits({ curriculumId: cid }))),
    Promise.all(programIds.map((pid) => listCompetencies({ programId: pid }))),
    targetStudentIds.length > 0
      ? listStudentLearningGoals({ studentIds: targetStudentIds, limit: 100 })
      : Promise.resolve([]),
  ]);

  const allUnits = unitsLists.flat();
  const allCompetencies = compLists.flat();

  const studentRows = await Promise.all(
    targetStudentIds.map(async (sid) => {
      const cls =
        targetClasses.find((c) =>
          (scope.studentIdsByClass.get(c.id) ?? []).includes(sid)
        ) ?? targetClasses[0];
      const [student, compHistory, subs, att, logs] = await Promise.all([
        getStudentById(sid),
        listCompetencyProgress({ studentId: sid, limit: 150 }),
        listSubmissions({ studentId: sid, classGroupId: cls?.id }),
        listAttendance({ studentId: sid, classGroupId: cls?.id }),
        listPracticeLogs({ studentId: sid, classGroupId: cls?.id }),
      ]);

      const stuResults = teacherResults.filter((r) => r.studentId === sid);
      const stuComps = allCompetencies.filter(
        (c) =>
          c.programId === cls?.programId &&
          c.academicLevelId === cls?.academicLevelId
      );
      const stuAssessments = teacherAssessments.filter(
        (a) => !a.classGroupId || a.classGroupId === cls?.id
      );

      const learningOutcomes = evaluateStudentLearningOutcomes({
        competencies: stuComps,
        competencyHistory: compHistory,
        assessments: stuAssessments,
        publishedResults: stuResults,
      });

      const riskReport = computeStudentRiskAndDevelopment({
        studentId: sid,
        assessments: stuAssessments,
        submissions: subs,
        publishedResults: stuResults,
        attendance: att,
        competencies: stuComps,
        competencyHistory: compHistory,
        practiceLogs: logs,
        gradingPolicy,
        qualityPolicy: qualityPolicyRes.policy,
      });

      return {
        studentId: sid,
        fullName: student?.fullName ?? sid,
        classGroupId: cls?.id ?? "",
        programId: cls?.programId ?? "",
        academicLevelId: cls?.academicLevelId ?? ("initiation" as AcademicLevelId),
        riskReport,
        learningOutcomes,
      };
    })
  );

  const curriculumCoverage = computeCurriculumCoverage({
    units: allUnits,
    competencies: allCompetencies,
    sessions: sessionsRes.items,
    assessments: teacherAssessments,
  });

  const assessmentTypeById = new Map(
    teacherAssessments.map((a) => [a.id, a.assessmentType])
  );
  const practicalSet = new Set([
    "practical_instrument",
    "vocal_technique",
    "rhythm_timing",
    "ear_training",
    "performance",
    "music_production_project",
  ]);
  let practicalCount = 0;
  for (const r of teacherResults) {
    const t = assessmentTypeById.get(r.assessmentId);
    if (t && practicalSet.has(t)) practicalCount += 1;
  }

  return {
    assignedClasses: targetClasses.map((c) => ({
      id: c.id,
      code: c.code,
      name: c.name,
      programId: c.programId,
      academicLevelId: c.academicLevelId,
      studentCount: (scope.studentIdsByClass.get(c.id) ?? []).length,
    })),
    students: studentRows,
    curriculumCoverage,
    learningGoals: rawGoals.map(projectLearningGoalForStaff),
    evaluationHistorySummary: {
      totalPublished: teacherResults.length,
      practicalCount,
      theoreticalOrOtherCount: teacherResults.length - practicalCount,
    },
  };
}

export async function buildInstitutionalAcademicQualityOverview(filters?: {
  programId?: string;
  academicLevelId?: string;
  academicPeriodId?: string;
}): Promise<{
  policy: AcademicQualityPolicyDocument;
  policyIsDefault: boolean;
  teacherConsistency: ReturnType<typeof computeTeacherEvaluationConsistency>;
  curriculumCoverage: ReturnType<typeof computeCurriculumCoverage>;
  recurringDifficulties: ReturnType<typeof identifyRecurringDifficultyAreas>;
  progressionAndRetention: ReturnType<
    typeof computeInstitutionalProgressionAndRetention
  >;
  programLevelComparisons: Array<{
    programId: string;
    academicLevelId: string;
    publishedResultsCount: number;
    averagePercentage: number | null;
    passRatePct: number | null;
  }>;
  interventionsSummary: {
    openCount: number;
    inProgressCount: number;
    monitoringCount: number;
    resolvedCount: number;
  };
}> {
  const validLevelId: AcademicLevelId | undefined =
    filters?.academicLevelId &&
    (OFFICIAL_ACADEMIC_LEVEL_IDS as readonly string[]).includes(
      filters.academicLevelId
    )
      ? (filters.academicLevelId as AcademicLevelId)
      : undefined;

  const [
    gradingPolicy,
    qualityPolicyRes,
    assessments,
    publishedResults,
    competencies,
    competencyHistory,
    subjects,
    units,
    sessionsRes,
    periods,
    enrollmentsRes,
    progressionRequests,
    certificates,
    interventions,
  ] = await Promise.all([
    getGradingPolicy(),
    getAcademicQualityPolicy(),
    listAssessments({
      programId: filters?.programId,
      academicLevelId: validLevelId,
    }),
    listAssessmentResults({ status: "published" }),
    listCompetencies({
      programId: filters?.programId,
      academicLevelId: validLevelId,
    }),
    listCompetencyProgress({
      programId: filters?.programId,
      academicLevelId: validLevelId,
      limit: 300,
    }),
    listSubjects({
      programId: filters?.programId,
      academicLevelId: validLevelId,
    }),
    listUnits({}),
    listClassSessions({ limit: 250 }),
    listAcademicPeriods(),
    listEnrollments({
      programId: filters?.programId,
      limit: 300,
    }),
    listProgressionRequests({ programId: filters?.programId }),
    listCertificates({ programId: filters?.programId }),
    listAcademicInterventions({ programId: filters?.programId, limit: 100 }),
  ]);

  const filteredEnrollments = filters?.academicPeriodId
    ? enrollmentsRes.items.filter(
        (e) => e.academicPeriodId === filters.academicPeriodId
      )
    : enrollmentsRes.items;

  const filteredResults = publishedResults.filter(
    (r) =>
      (!filters?.programId || r.programId === filters.programId) &&
      (!filters?.academicLevelId ||
        r.academicLevelId === filters.academicLevelId)
  );

  const studentIds = Array.from(
    new Set([
      ...filteredEnrollments.map((e) => e.studentId),
      ...filteredResults.map((r) => r.studentId),
    ])
  );

  const teacherConsistency = computeTeacherEvaluationConsistency({
    assessments,
    publishedResults: filteredResults,
    policy: qualityPolicyRes.policy,
  });

  const curriculumCoverage = computeCurriculumCoverage({
    units,
    competencies,
    sessions: sessionsRes.items,
    assessments,
  });

  const recurringDifficulties = identifyRecurringDifficultyAreas({
    studentIds,
    competencies,
    competencyHistory,
    subjects,
    publishedResults: filteredResults,
    passingThreshold: gradingPolicy.passingThreshold,
    policy: qualityPolicyRes.policy,
  });

  const progressionAndRetention = computeInstitutionalProgressionAndRetention({
    academicPeriods: periods,
    enrollments: filteredEnrollments,
    progressionRequests,
    certificates,
  });

  // Program & level comparison matrix (from real published results only)
  const plBuckets = new Map<
    string,
    { programId: string; academicLevelId: string; scores: number[]; passed: number }
  >();
  for (const r of filteredResults) {
    const key = `${r.programId}::${r.academicLevelId}`;
    const cur = plBuckets.get(key) ?? {
      programId: r.programId,
      academicLevelId: r.academicLevelId,
      scores: [],
      passed: 0,
    };
    cur.scores.push(r.percentageScore);
    if (r.passed) cur.passed += 1;
    plBuckets.set(key, cur);
  }

  const programLevelComparisons = Array.from(plBuckets.values()).map((b) => ({
    programId: b.programId,
    academicLevelId: b.academicLevelId,
    publishedResultsCount: b.scores.length,
    averagePercentage:
      b.scores.length > 0
        ? Math.round(
            (b.scores.reduce((a, c) => a + c, 0) / b.scores.length) * 10
          ) / 10
        : null,
    passRatePct:
      b.scores.length > 0
        ? Math.round((b.passed / b.scores.length) * 1000) / 10
        : null,
  }));

  return {
    policy: qualityPolicyRes.policy,
    policyIsDefault: qualityPolicyRes.isDefault,
    teacherConsistency,
    curriculumCoverage,
    recurringDifficulties,
    progressionAndRetention,
    programLevelComparisons,
    interventionsSummary: {
      openCount: interventions.filter((i) => i.status === "open").length,
      inProgressCount: interventions.filter((i) => i.status === "in_progress")
        .length,
      monitoringCount: interventions.filter((i) => i.status === "monitoring")
        .length,
      resolvedCount: interventions.filter(
        (i) => i.status === "resolved" || i.status === "closed"
      ).length,
    },
  };
}
