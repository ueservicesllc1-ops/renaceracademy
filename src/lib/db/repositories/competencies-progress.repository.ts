import { getAdminDb } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { nowTimestamp, toIsoString } from "@/lib/firebase/timestamps";
import type { UserRole } from "@/lib/auth/roles";
import type { AcademicLevelId } from "@/lib/db/models";
import type {
  AcademicProgressionRequestDocument,
  CompetencyAchievementState,
  ProgressionStatus,
  StudentCompetencyProgressDocument,
} from "@/lib/db/assessment-models";
import {
  ACHIEVED_COMPETENCY_STATES,
  computeStudentProgressSummary,
  type StudentProgressComputation,
} from "@/lib/assessments/progress-engine";
import { writeAuditLog } from "./audit-logs.repository";
import { createInAppNotification } from "./notifications.repository";
import { getStudentById } from "./students.repository";
import { listEnrollments } from "./enrollments.repository";
import { listCompetencies } from "./resources.repository";
import { listSubjects } from "./subjects.repository";
import {
  getGradingPolicy,
  listAssessmentResults,
  listAssessments,
} from "./assessments.repository";

function mapCompetencyProgress(
  id: string,
  d: Record<string, unknown>
): StudentCompetencyProgressDocument {
  return {
    id,
    studentId: String(d.studentId ?? ""),
    programId: String(d.programId ?? ""),
    academicLevelId: (d.academicLevelId as AcademicLevelId) ?? "initiation",
    curriculumVersionId:
      typeof d.curriculumVersionId === "string" ? d.curriculumVersionId : null,
    subjectId: typeof d.subjectId === "string" ? d.subjectId : null,
    competencyId: String(d.competencyId ?? ""),
    teacherId: String(d.teacherId ?? ""),
    assessmentId: typeof d.assessmentId === "string" ? d.assessmentId : null,
    state: (d.state as CompetencyAchievementState) ?? "not_assessed",
    evidence: String(d.evidence ?? ""),
    feedback: String(d.feedback ?? ""),
    evaluatedAt: toIsoString(d.evaluatedAt) ?? "",
    createdAt: toIsoString(d.createdAt) ?? "",
  };
}

function mapProgressionRequest(
  id: string,
  d: Record<string, unknown>
): AcademicProgressionRequestDocument {
  const elig = (d.eligibilitySummary ?? {}) as Record<string, unknown>;
  return {
    id,
    studentId: String(d.studentId ?? ""),
    programId: String(d.programId ?? ""),
    fromAcademicLevelId: (d.fromAcademicLevelId as AcademicLevelId) ?? "initiation",
    toAcademicLevelId: (d.toAcademicLevelId as AcademicLevelId) ?? "beginner",
    curriculumVersionId:
      typeof d.curriculumVersionId === "string" ? d.curriculumVersionId : null,
    status: (d.status as ProgressionStatus) ?? "under_review",
    eligibilitySummary: {
      requiredSubjectsCompleted: Boolean(elig.requiredSubjectsCompleted),
      requiredCompetenciesEvaluated: Boolean(elig.requiredCompetenciesEvaluated),
      minimumThresholdMet: Boolean(elig.minimumThresholdMet),
      averagePercentage:
        typeof elig.averagePercentage === "number" ? elig.averagePercentage : null,
    },
    recommendationNotes: String(d.recommendationNotes ?? ""),
    requestedByUid: String(d.requestedByUid ?? ""),
    requestedAt: toIsoString(d.requestedAt) ?? "",
    decisionNotes: String(d.decisionNotes ?? ""),
    decidedByUid: typeof d.decidedByUid === "string" ? d.decidedByUid : null,
    decidedAt: toIsoString(d.decidedAt),
    updatedAt: toIsoString(d.updatedAt) ?? "",
  };
}

export async function listCompetencyProgress(filters?: {
  studentId?: string;
  programId?: string;
  academicLevelId?: string;
  competencyId?: string;
  limit?: number;
}): Promise<StudentCompetencyProgressDocument[]> {
  const db = getAdminDb();
  const snap = await db
    .collection(COLLECTIONS.studentCompetencyProgress)
    .limit(filters?.limit ?? 300)
    .get();

  let items = snap.docs.map((doc) => mapCompetencyProgress(doc.id, doc.data()));
  if (filters?.studentId) items = items.filter((e) => e.studentId === filters.studentId);
  if (filters?.programId) items = items.filter((e) => e.programId === filters.programId);
  if (filters?.academicLevelId)
    items = items.filter((e) => e.academicLevelId === filters.academicLevelId);
  if (filters?.competencyId)
    items = items.filter((e) => e.competencyId === filters.competencyId);

  return items.sort((a, b) => b.evaluatedAt.localeCompare(a.evaluatedAt));
}

/**
 * Append-only competency evaluation.
 * Preserves full historical evaluations whenever a student is reassessed.
 */
export async function recordCompetencyEvaluation(params: {
  actorUid: string;
  actorRole: UserRole;
  studentId: string;
  programId: string;
  academicLevelId: AcademicLevelId;
  curriculumVersionId: string | null;
  subjectId: string | null;
  competencyId: string;
  assessmentId: string | null;
  state: CompetencyAchievementState;
  evidence: string;
  feedback: string;
}): Promise<StudentCompetencyProgressDocument> {
  const db = getAdminDb();
  const ref = db.collection(COLLECTIONS.studentCompetencyProgress).doc();
  const now = nowTimestamp();

  await ref.set({
    studentId: params.studentId,
    programId: params.programId,
    academicLevelId: params.academicLevelId,
    curriculumVersionId: params.curriculumVersionId,
    subjectId: params.subjectId,
    competencyId: params.competencyId,
    teacherId: params.actorUid,
    assessmentId: params.assessmentId,
    state: params.state,
    evidence: params.evidence,
    feedback: params.feedback,
    evaluatedAt: now,
    createdAt: now,
  });

  await writeAuditLog({
    action: "competency.evaluated",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.studentCompetencyProgress,
    targetId: ref.id,
    summary: `Recorded competency state "${params.state}" for student ${params.studentId}`,
    metadata: {
      studentId: params.studentId,
      competencyId: params.competencyId,
      state: params.state,
      assessmentId: params.assessmentId,
    },
  });

  if (ACHIEVED_COMPETENCY_STATES.includes(params.state)) {
    await createInAppNotification({
      recipientUid: params.studentId,
      type: "competency.achieved",
      title: "Competency Milestone Recorded",
      message: `A teacher recorded competency achievement (${params.state}).`,
      relatedEntityType: "competency",
      relatedEntityId: params.competencyId,
    }).catch(() => undefined);
  }

  const snap = await ref.get();
  return mapCompetencyProgress(snap.id, snap.data() ?? {});
}

export async function getStudentFullProgress(studentId: string): Promise<{
  student: Awaited<ReturnType<typeof getStudentById>>;
  activeProgramId: string | null;
  academicLevelId: AcademicLevelId;
  progress: StudentProgressComputation;
  competencyHistory: StudentCompetencyProgressDocument[];
  progressionRequests: AcademicProgressionRequestDocument[];
}> {
  const student = await getStudentById(studentId);
  const enrollments = await listEnrollments({ studentId, limit: 20 });
  const activeEnrollment =
    enrollments.items.find((e) => e.enrollmentStatus === "active") ??
    enrollments.items[0] ??
    null;

  const activeProgramId =
    activeEnrollment?.programId ?? student?.academicProgramIds[0] ?? null;
  const academicLevelId: AcademicLevelId =
    activeEnrollment?.academicLevelId ?? student?.currentAcademicLevel ?? "initiation";

  const [subjects, assessments, publishedResults, competencies, competencyHistory, policy, progressionRequests] =
    await Promise.all([
      activeProgramId
        ? listSubjects({ programId: activeProgramId, academicLevelId })
        : Promise.resolve([]),
      activeProgramId
        ? listAssessments({ programId: activeProgramId, academicLevelId })
        : Promise.resolve([]),
      listAssessmentResults({ studentId, status: "published" }),
      activeProgramId
        ? listCompetencies({ programId: activeProgramId, academicLevelId })
        : Promise.resolve([]),
      listCompetencyProgress({ studentId }),
      getGradingPolicy(),
      listProgressionRequests({ studentId }),
    ]);

  const progress = computeStudentProgressSummary({
    subjects,
    assessments,
    publishedResults,
    competencies,
    competencyHistory,
    policy,
  });

  return {
    student,
    activeProgramId,
    academicLevelId,
    progress,
    competencyHistory,
    progressionRequests,
  };
}

export async function listProgressionRequests(filters?: {
  studentId?: string;
  programId?: string;
  status?: ProgressionStatus;
}): Promise<AcademicProgressionRequestDocument[]> {
  const db = getAdminDb();
  const snap = await db
    .collection(COLLECTIONS.academicProgressionRequests)
    .limit(200)
    .get();

  let items = snap.docs.map((doc) => mapProgressionRequest(doc.id, doc.data()));
  if (filters?.studentId) items = items.filter((r) => r.studentId === filters.studentId);
  if (filters?.programId) items = items.filter((r) => r.programId === filters.programId);
  if (filters?.status) items = items.filter((r) => r.status === filters.status);

  return items.sort((a, b) => b.requestedAt.localeCompare(a.requestedAt));
}

/**
 * Creates a controlled academic level progression recommendation.
 * Never automatically promotes a student.
 */
export async function createProgressionRequest(params: {
  actorUid: string;
  actorRole: UserRole;
  studentId: string;
  programId: string;
  fromAcademicLevelId: AcademicLevelId;
  toAcademicLevelId: AcademicLevelId;
  curriculumVersionId: string | null;
  recommendationNotes: string;
}): Promise<AcademicProgressionRequestDocument> {
  const full = await getStudentFullProgress(params.studentId);
  const db = getAdminDb();
  const ref = db.collection(COLLECTIONS.academicProgressionRequests).doc();
  const now = nowTimestamp();

  await ref.set({
    studentId: params.studentId,
    programId: params.programId,
    fromAcademicLevelId: params.fromAcademicLevelId,
    toAcademicLevelId: params.toAcademicLevelId,
    curriculumVersionId: params.curriculumVersionId,
    status: "under_review",
    eligibilitySummary: {
      requiredSubjectsCompleted: full.progress.eligibility.requiredSubjectsCompleted,
      requiredCompetenciesEvaluated:
        full.progress.eligibility.requiredCompetenciesEvaluated,
      minimumThresholdMet: full.progress.eligibility.minimumThresholdMet,
      averagePercentage: full.progress.averagePercentage,
    },
    recommendationNotes: params.recommendationNotes,
    requestedByUid: params.actorUid,
    requestedAt: now,
    decisionNotes: "",
    decidedByUid: null,
    decidedAt: null,
    updatedAt: now,
  });

  await writeAuditLog({
    action: "progression.requested",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.academicProgressionRequests,
    targetId: ref.id,
    summary: `Submitted progression review (${params.fromAcademicLevelId} -> ${params.toAcademicLevelId}) for student ${params.studentId}`,
    metadata: {
      studentId: params.studentId,
      fromAcademicLevelId: params.fromAcademicLevelId,
      toAcademicLevelId: params.toAcademicLevelId,
    },
  });

  const snap = await ref.get();
  return mapProgressionRequest(snap.id, snap.data() ?? {});
}

/**
 * Authorized academic leadership decision on a progression request.
 * Only updates student's currentAcademicLevel upon explicit `approved` decision,
 * preserving previous level history in the progression request record.
 */
export async function decideProgressionRequest(params: {
  requestId: string;
  decision: "under_review" | "approved" | "rejected";
  decisionNotes: string;
  actorUid: string;
  actorRole: UserRole;
}): Promise<AcademicProgressionRequestDocument> {
  const db = getAdminDb();
  const ref = db.collection(COLLECTIONS.academicProgressionRequests).doc(params.requestId);
  const snap = await ref.get();
  if (!snap.exists) throw new Error("Progression request not found");

  const existing = mapProgressionRequest(snap.id, snap.data() ?? {});
  const now = nowTimestamp();

  await db.runTransaction(async (tx) => {
    tx.update(ref, {
      status: params.decision,
      decisionNotes: params.decisionNotes,
      decidedByUid: params.actorUid,
      decidedAt: now,
      updatedAt: now,
    });

    if (params.decision === "approved") {
      const studentRef = db.collection(COLLECTIONS.students).doc(existing.studentId);
      const studentSnap = await tx.get(studentRef);
      if (studentSnap.exists) {
        tx.update(studentRef, {
          currentAcademicLevel: existing.toAcademicLevelId,
          updatedAt: now,
        });
      }
    }
  });

  await writeAuditLog({
    action: "progression.decided",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.academicProgressionRequests,
    targetId: params.requestId,
    summary: `Progression request ${params.decision} (${existing.fromAcademicLevelId} -> ${existing.toAcademicLevelId})`,
    metadata: {
      studentId: existing.studentId,
      decision: params.decision,
      fromAcademicLevelId: existing.fromAcademicLevelId,
      toAcademicLevelId: existing.toAcademicLevelId,
    },
  });

  if (params.decision === "approved" || params.decision === "rejected") {
    await createInAppNotification({
      recipientUid: existing.studentId,
      type: "progression.decided",
      title: "Academic Progression Decision",
      message: `Your progression review to ${existing.toAcademicLevelId} was ${params.decision}.`,
      relatedEntityType: "progression",
      relatedEntityId: params.requestId,
    }).catch(() => undefined);
  }

  const updated = await ref.get();
  return mapProgressionRequest(updated.id, updated.data() ?? {});
}
