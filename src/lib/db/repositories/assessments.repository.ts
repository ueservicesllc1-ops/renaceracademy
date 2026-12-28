import { getAdminDb } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { nowTimestamp, toIsoString } from "@/lib/firebase/timestamps";
import type { UserRole } from "@/lib/auth/roles";
import type { AcademicLevelId } from "@/lib/db/models";
import type {
  AssessmentDocument,
  AssessmentResultDocument,
  AssessmentRubricDocument,
  AssessmentStatus,
  AssessmentSubmissionDocument,
  AssessmentType,
  GradebookRecordDocument,
  GradingPolicyDocument,
  RubricCriterion,
  RubricCriterionScore,
  SubmissionRevisionEntry,
  SubmissionType,
} from "@/lib/db/assessment-models";
import {
  DEFAULT_GRADING_POLICY,
  calculateRubricScore,
  calculateWeightedFinalGrade,
  resolvePerformanceBand,
  roundScore,
  validateRubricConsistency,
} from "@/lib/assessments/grading-engine";
import { writeAuditLog } from "./audit-logs.repository";
import { createInAppNotification } from "./notifications.repository";
import { listClassAssignments } from "./classes.repository";

const GRADING_POLICY_DOC_ID = "grading_policy";

function mapAssessment(id: string, d: Record<string, unknown>): AssessmentDocument {
  return {
    id,
    title: String(d.title ?? ""),
    description: String(d.description ?? ""),
    assessmentType: (d.assessmentType as AssessmentType) ?? "practical_instrument",
    programId: String(d.programId ?? ""),
    academicLevelId: (d.academicLevelId as AcademicLevelId) ?? "initiation",
    curriculumVersionId:
      typeof d.curriculumVersionId === "string" ? d.curriculumVersionId : null,
    subjectId: String(d.subjectId ?? ""),
    unitId: typeof d.unitId === "string" ? d.unitId : null,
    topicId: typeof d.topicId === "string" ? d.topicId : null,
    classGroupId: typeof d.classGroupId === "string" ? d.classGroupId : null,
    teacherId: typeof d.teacherId === "string" ? d.teacherId : null,
    competencyIds: Array.isArray(d.competencyIds) ? d.competencyIds.map(String) : [],
    evaluationInstructions: String(d.evaluationInstructions ?? ""),
    maxScore: Number(d.maxScore ?? 100),
    passingScore: Number(d.passingScore ?? 70),
    weight: Number(d.weight ?? 20),
    assessmentDate: String(d.assessmentDate ?? ""),
    submissionDeadline:
      typeof d.submissionDeadline === "string" ? d.submissionDeadline : null,
    status: (d.status as AssessmentStatus) ?? "draft",
    isInstitutionalTemplate: Boolean(d.isInstitutionalTemplate),
    createdByUid: String(d.createdByUid ?? ""),
    createdAt: toIsoString(d.createdAt) ?? "",
    updatedAt: toIsoString(d.updatedAt) ?? "",
  };
}

function mapSubmission(
  id: string,
  d: Record<string, unknown>
): AssessmentSubmissionDocument {
  return {
    id,
    assessmentId: String(d.assessmentId ?? ""),
    studentId: String(d.studentId ?? ""),
    classGroupId: typeof d.classGroupId === "string" ? d.classGroupId : null,
    submissionType: (d.submissionType as SubmissionType) ?? "written_response",
    writtenResponse: String(d.writtenResponse ?? ""),
    externalUrl: typeof d.externalUrl === "string" ? d.externalUrl : null,
    storageKey: typeof d.storageKey === "string" ? d.storageKey : null,
    mediaAssetId: typeof d.mediaAssetId === "string" ? d.mediaAssetId : null,
    uploadVerified: Boolean(d.uploadVerified),
    fileName: typeof d.fileName === "string" ? d.fileName : null,
    status: (d.status as AssessmentSubmissionDocument["status"]) ?? "not_started",
    revisionCount: Number(d.revisionCount ?? 0),
    history: Array.isArray(d.history) ? (d.history as SubmissionRevisionEntry[]) : [],
    returnReason: typeof d.returnReason === "string" ? d.returnReason : null,
    submittedAt: toIsoString(d.submittedAt),
    updatedAt: toIsoString(d.updatedAt) ?? "",
  };
}

function mapResult(id: string, d: Record<string, unknown>): AssessmentResultDocument {
  return {
    id,
    assessmentId: String(d.assessmentId ?? ""),
    studentId: String(d.studentId ?? ""),
    programId: String(d.programId ?? ""),
    academicLevelId: (d.academicLevelId as AcademicLevelId) ?? "initiation",
    curriculumVersionId:
      typeof d.curriculumVersionId === "string" ? d.curriculumVersionId : null,
    subjectId: String(d.subjectId ?? ""),
    classGroupId: typeof d.classGroupId === "string" ? d.classGroupId : null,
    teacherId: String(d.teacherId ?? ""),
    rawScore: Number(d.rawScore ?? 0),
    maxScore: Number(d.maxScore ?? 100),
    percentageScore: Number(d.percentageScore ?? 0),
    performanceLabel: String(d.performanceLabel ?? ""),
    passed: Boolean(d.passed),
    rubricScores: Array.isArray(d.rubricScores)
      ? (d.rubricScores as RubricCriterionScore[])
      : [],
    publicFeedback: String(d.publicFeedback ?? ""),
    privateTeacherNotes: String(d.privateTeacherNotes ?? ""),
    status: d.status === "published" ? "published" : "draft",
    gradingHistory: Array.isArray(d.gradingHistory)
      ? (d.gradingHistory as AssessmentResultDocument["gradingHistory"])
      : [],
    evaluatedAt: toIsoString(d.evaluatedAt) ?? "",
    publishedAt: toIsoString(d.publishedAt),
    publishedByUid: typeof d.publishedByUid === "string" ? d.publishedByUid : null,
    updatedAt: toIsoString(d.updatedAt) ?? "",
  };
}

export async function getGradingPolicy(): Promise<GradingPolicyDocument> {
  const db = getAdminDb();
  const snap = await db
    .collection(COLLECTIONS.institutionConfig)
    .doc(GRADING_POLICY_DOC_ID)
    .get();

  if (!snap.exists) {
    return DEFAULT_GRADING_POLICY;
  }
  const d = snap.data() ?? {};
  return {
    id: GRADING_POLICY_DOC_ID,
    scaleBands: Array.isArray(d.scaleBands)
      ? (d.scaleBands as GradingPolicyDocument["scaleBands"])
      : DEFAULT_GRADING_POLICY.scaleBands,
    passingThreshold: Number(d.passingThreshold ?? DEFAULT_GRADING_POLICY.passingThreshold),
    decimalPrecision: Number(d.decimalPrecision ?? DEFAULT_GRADING_POLICY.decimalPrecision),
    displayFormat:
      d.displayFormat === "numeric" || d.displayFormat === "descriptive"
        ? d.displayFormat
        : "both",
    allowIncompleteWeightedGrade: Boolean(d.allowIncompleteWeightedGrade),
    updatedAt: toIsoString(d.updatedAt) ?? "",
    updatedByUid: typeof d.updatedByUid === "string" ? d.updatedByUid : null,
  };
}

export async function updateGradingPolicy(params: {
  actorUid: string;
  actorRole: UserRole;
  policy: Omit<GradingPolicyDocument, "id" | "updatedAt" | "updatedByUid">;
}): Promise<GradingPolicyDocument> {
  const db = getAdminDb();
  await db
    .collection(COLLECTIONS.institutionConfig)
    .doc(GRADING_POLICY_DOC_ID)
    .set(
      {
        ...params.policy,
        updatedAt: nowTimestamp(),
        updatedByUid: params.actorUid,
      },
      { merge: true }
    );

  await writeAuditLog({
    action: "grading_policy.updated",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.institutionConfig,
    targetId: GRADING_POLICY_DOC_ID,
    summary: "Updated institutional grading scale and policy",
    metadata: {
      passingThreshold: params.policy.passingThreshold,
      allowIncompleteWeightedGrade: params.policy.allowIncompleteWeightedGrade,
    },
  });

  return getGradingPolicy();
}

export async function listAssessments(filters?: {
  programId?: string;
  academicLevelId?: string;
  subjectId?: string;
  classGroupId?: string;
  teacherId?: string;
  status?: string;
  limit?: number;
}): Promise<AssessmentDocument[]> {
  const db = getAdminDb();
  const snap = await db
    .collection(COLLECTIONS.assessments)
    .limit(filters?.limit ?? 150)
    .get();

  let items = snap.docs.map((doc) => mapAssessment(doc.id, doc.data()));
  if (filters?.programId) items = items.filter((a) => a.programId === filters.programId);
  if (filters?.academicLevelId)
    items = items.filter((a) => a.academicLevelId === filters.academicLevelId);
  if (filters?.subjectId) items = items.filter((a) => a.subjectId === filters.subjectId);
  if (filters?.classGroupId)
    items = items.filter((a) => a.classGroupId === filters.classGroupId);
  if (filters?.teacherId) items = items.filter((a) => a.teacherId === filters.teacherId);
  if (filters?.status) items = items.filter((a) => a.status === filters.status);

  return items.sort((a, b) => b.assessmentDate.localeCompare(a.assessmentDate));
}

export async function getAssessmentById(id: string): Promise<AssessmentDocument | null> {
  const db = getAdminDb();
  const snap = await db.collection(COLLECTIONS.assessments).doc(id).get();
  if (!snap.exists) return null;
  return mapAssessment(snap.id, snap.data() ?? {});
}

export async function createAssessment(params: {
  actorUid: string;
  actorRole: UserRole;
  input: Omit<AssessmentDocument, "id" | "createdByUid" | "createdAt" | "updatedAt">;
}): Promise<AssessmentDocument> {
  const db = getAdminDb();
  const ref = db.collection(COLLECTIONS.assessments).doc();
  const now = nowTimestamp();

  await ref.set({
    ...params.input,
    createdByUid: params.actorUid,
    createdAt: now,
    updatedAt: now,
  });

  await writeAuditLog({
    action: "assessment.created",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.assessments,
    targetId: ref.id,
    summary: `Created assessment "${params.input.title}"`,
    metadata: {
      programId: params.input.programId,
      academicLevelId: params.input.academicLevelId,
      classGroupId: params.input.classGroupId,
      status: params.input.status,
    },
  });

  if (
    params.input.classGroupId &&
    (params.input.status === "published" || params.input.status === "open")
  ) {
    const roster = await listClassAssignments({
      classGroupId: params.input.classGroupId,
      activeOnly: true,
    });
    await Promise.all(
      roster.map((assignment) =>
        createInAppNotification({
          recipientUid: assignment.studentId,
          type: "assessment.assigned",
          title: "New Assessment Assigned",
          message: `"${params.input.title}" has been assigned for ${params.input.assessmentDate}.`,
          relatedEntityType: "assessment",
          relatedEntityId: ref.id,
        }).catch(() => undefined)
      )
    );
  }

  return (await getAssessmentById(ref.id))!;
}

export async function updateAssessment(params: {
  id: string;
  actorUid: string;
  actorRole: UserRole;
  updates: Partial<AssessmentDocument>;
}): Promise<AssessmentDocument> {
  const db = getAdminDb();
  const existing = await getAssessmentById(params.id);
  if (!existing) throw new Error("Assessment not found");

  await db
    .collection(COLLECTIONS.assessments)
    .doc(params.id)
    .update({
      ...params.updates,
      updatedAt: nowTimestamp(),
    });

  await writeAuditLog({
    action: "assessment.updated",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.assessments,
    targetId: params.id,
    summary: `Updated assessment "${existing.title}"`,
    metadata: { updates: Object.keys(params.updates) },
  });

  return (await getAssessmentById(params.id))!;
}

export async function getRubricByAssessmentId(
  assessmentId: string
): Promise<AssessmentRubricDocument | null> {
  const db = getAdminDb();
  const snap = await db.collection(COLLECTIONS.assessmentRubrics).doc(assessmentId).get();
  if (!snap.exists) return null;
  const d = snap.data() ?? {};
  return {
    id: snap.id,
    assessmentId: String(d.assessmentId ?? assessmentId),
    programId: String(d.programId ?? ""),
    criteria: Array.isArray(d.criteria) ? (d.criteria as RubricCriterion[]) : [],
    totalMaxPoints: Number(d.totalMaxPoints ?? 0),
    totalWeight: Number(d.totalWeight ?? 0),
    updatedByUid: String(d.updatedByUid ?? ""),
    createdAt: toIsoString(d.createdAt) ?? "",
    updatedAt: toIsoString(d.updatedAt) ?? "",
  };
}

export async function saveAssessmentRubric(params: {
  assessmentId: string;
  criteria: RubricCriterion[];
  actorUid: string;
  actorRole: UserRole;
}): Promise<AssessmentRubricDocument> {
  const assessment = await getAssessmentById(params.assessmentId);
  if (!assessment) throw new Error("Assessment not found");

  const validation = validateRubricConsistency(params.criteria, assessment.maxScore);
  if (!validation.valid) {
    throw new Error(validation.error ?? "Invalid rubric criteria");
  }

  const db = getAdminDb();
  const ref = db.collection(COLLECTIONS.assessmentRubrics).doc(params.assessmentId);
  const existing = await ref.get();
  const now = nowTimestamp();

  await ref.set(
    {
      assessmentId: params.assessmentId,
      programId: assessment.programId,
      criteria: params.criteria,
      totalMaxPoints: validation.totalMaxPoints,
      totalWeight: validation.totalWeight,
      updatedByUid: params.actorUid,
      createdAt: existing.exists ? existing.data()?.createdAt ?? now : now,
      updatedAt: now,
    },
    { merge: true }
  );

  await writeAuditLog({
    action: "rubric.saved",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.assessmentRubrics,
    targetId: params.assessmentId,
    summary: `Saved evaluation rubric for assessment "${assessment.title}"`,
    metadata: {
      criteriaCount: params.criteria.length,
      totalMaxPoints: validation.totalMaxPoints,
      totalWeight: validation.totalWeight,
    },
  });

  return (await getRubricByAssessmentId(params.assessmentId))!;
}

export async function listSubmissions(filters?: {
  assessmentId?: string;
  studentId?: string;
  classGroupId?: string;
  limit?: number;
}): Promise<AssessmentSubmissionDocument[]> {
  const db = getAdminDb();
  const snap = await db
    .collection(COLLECTIONS.assessmentSubmissions)
    .limit(filters?.limit ?? 200)
    .get();

  let items = snap.docs.map((doc) => mapSubmission(doc.id, doc.data()));
  if (filters?.assessmentId)
    items = items.filter((s) => s.assessmentId === filters.assessmentId);
  if (filters?.studentId) items = items.filter((s) => s.studentId === filters.studentId);
  if (filters?.classGroupId)
    items = items.filter((s) => s.classGroupId === filters.classGroupId);
  return items;
}

export async function submitAssessmentWork(params: {
  assessmentId: string;
  studentId: string;
  actorUid: string;
  actorRole: UserRole;
  submissionType: SubmissionType;
  writtenResponse: string;
  externalUrl: string | null;
  storageKey: string | null;
  mediaAssetId?: string | null;
  uploadVerified?: boolean;
  fileName: string | null;
}): Promise<AssessmentSubmissionDocument> {
  const assessment = await getAssessmentById(params.assessmentId);
  if (!assessment) throw new Error("Assessment not found");
  if (assessment.status !== "published" && assessment.status !== "open") {
    throw new Error("This assessment is not currently accepting submissions");
  }

  const db = getAdminDb();
  const submissionId = `${params.assessmentId}_${params.studentId}`;
  const ref = db.collection(COLLECTIONS.assessmentSubmissions).doc(submissionId);
  const nowIso = new Date().toISOString();

  const isLate = Boolean(
    assessment.submissionDeadline && nowIso.slice(0, 10) > assessment.submissionDeadline.slice(0, 10)
  );
  const submissionStatus: "submitted" | "late" = isLate ? "late" : "submitted";

  const saved = await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const existing = snap.exists ? mapSubmission(snap.id, snap.data() ?? {}) : null;
    const nextRevision = (existing?.revisionCount ?? 0) + 1;

    const historyEntry: SubmissionRevisionEntry = {
      revisionNumber: nextRevision,
      submissionType: params.submissionType,
      writtenResponse: params.writtenResponse,
      externalUrl: params.externalUrl,
      storageKey: params.storageKey,
      mediaAssetId: params.mediaAssetId ?? null,
      uploadVerified: Boolean(params.uploadVerified),
      fileName: params.fileName,
      submittedAt: nowIso,
      statusAtSubmission: submissionStatus,
    };

    const nextHistory = [...(existing?.history ?? []), historyEntry];

    const payload = {
      assessmentId: params.assessmentId,
      studentId: params.studentId,
      classGroupId: assessment.classGroupId,
      submissionType: params.submissionType,
      writtenResponse: params.writtenResponse,
      externalUrl: params.externalUrl,
      storageKey: params.storageKey,
      mediaAssetId: params.mediaAssetId ?? null,
      uploadVerified: Boolean(params.uploadVerified),
      fileName: params.fileName,
      status: submissionStatus,
      revisionCount: nextRevision,
      history: nextHistory,
      returnReason: null,
      submittedAt: nowTimestamp(),
      updatedAt: nowTimestamp(),
    };

    tx.set(ref, payload, { merge: true });
    return { nextRevision, submissionStatus };
  });

  await writeAuditLog({
    action: "submission.created",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.assessmentSubmissions,
    targetId: submissionId,
    summary: `Student submitted revision #${saved.nextRevision} for "${assessment.title}"`,
    metadata: {
      assessmentId: params.assessmentId,
      studentId: params.studentId,
      revisionNumber: saved.nextRevision,
      status: saved.submissionStatus,
    },
  });

  if (assessment.teacherId) {
    await createInAppNotification({
      recipientUid: assessment.teacherId,
      type: "submission.received",
      title: "Student Submission Received",
      message: `A student submitted revision #${saved.nextRevision} for "${assessment.title}".`,
      relatedEntityType: "assessment",
      relatedEntityId: params.assessmentId,
    }).catch(() => undefined);
  }

  const finalSnap = await ref.get();
  return mapSubmission(finalSnap.id, finalSnap.data() ?? {});
}

export async function listAssessmentResults(filters?: {
  assessmentId?: string;
  studentId?: string;
  classGroupId?: string;
  teacherId?: string;
  status?: "draft" | "published";
  limit?: number;
}): Promise<AssessmentResultDocument[]> {
  const db = getAdminDb();
  const snap = await db
    .collection(COLLECTIONS.assessmentResults)
    .limit(filters?.limit ?? 300)
    .get();

  let items = snap.docs.map((doc) => mapResult(doc.id, doc.data()));
  if (filters?.assessmentId)
    items = items.filter((r) => r.assessmentId === filters.assessmentId);
  if (filters?.studentId) items = items.filter((r) => r.studentId === filters.studentId);
  if (filters?.classGroupId)
    items = items.filter((r) => r.classGroupId === filters.classGroupId);
  if (filters?.teacherId) items = items.filter((r) => r.teacherId === filters.teacherId);
  if (filters?.status) items = items.filter((r) => r.status === filters.status);
  return items;
}

async function recalculateStudentGradebookRecord(params: {
  classGroupId: string;
  studentId: string;
  teacherId: string;
  programId: string;
  academicLevelId: AcademicLevelId;
  policy: GradingPolicyDocument;
}): Promise<GradebookRecordDocument> {
  const [classAssessments, studentResults] = await Promise.all([
    listAssessments({ classGroupId: params.classGroupId }),
    listAssessmentResults({
      classGroupId: params.classGroupId,
      studentId: params.studentId,
    }),
  ]);

  const activeAssessments = classAssessments.filter(
    (a) => a.status !== "draft" && a.status !== "archived"
  );
  const resultMap = new Map(studentResults.map((r) => [r.assessmentId, r]));

  const weightedInputs = activeAssessments.map((a) => {
    const res = resultMap.get(a.id);
    return {
      assessmentId: a.id,
      weight: a.weight,
      maxScore: a.maxScore,
      rawScore: res ? res.rawScore : null,
      status: res ? res.status : ("missing" as const),
    };
  });

  const computed = calculateWeightedFinalGrade(weightedInputs, params.policy);
  const db = getAdminDb();
  const recordId = `${params.classGroupId}_${params.studentId}`;
  const now = nowTimestamp();

  await db
    .collection(COLLECTIONS.gradebookRecords)
    .doc(recordId)
    .set(
      {
        classGroupId: params.classGroupId,
        studentId: params.studentId,
        teacherId: params.teacherId,
        programId: params.programId,
        academicLevelId: params.academicLevelId,
        weightedPercentage: computed.weightedPercentage,
        performanceLabel: computed.performanceLabel,
        passed: computed.passed,
        isComplete: computed.isComplete,
        completedAssessmentCount: computed.completedCount,
        totalAssessmentCount: computed.totalCount,
        updatedAt: now,
      },
      { merge: true }
    );

  return {
    id: recordId,
    classGroupId: params.classGroupId,
    studentId: params.studentId,
    teacherId: params.teacherId,
    programId: params.programId,
    academicLevelId: params.academicLevelId,
    weightedPercentage: computed.weightedPercentage,
    performanceLabel: computed.performanceLabel,
    passed: computed.passed,
    isComplete: computed.isComplete,
    completedAssessmentCount: computed.completedCount,
    totalAssessmentCount: computed.totalCount,
    updatedAt: new Date().toISOString(),
  };
}

export async function evaluateStudentAssessment(params: {
  assessmentId: string;
  studentId: string;
  actorUid: string;
  actorRole: UserRole;
  action: "save_draft" | "publish" | "return_for_revision";
  rawScore?: number;
  rubricScores: RubricCriterionScore[];
  publicFeedback: string;
  privateTeacherNotes: string;
  returnReason?: string;
}): Promise<{ result: AssessmentResultDocument | null; submissionStatus: string }> {
  const assessment = await getAssessmentById(params.assessmentId);
  if (!assessment) throw new Error("Assessment not found");

  const db = getAdminDb();
  const docId = `${params.assessmentId}_${params.studentId}`;
  const submissionRef = db.collection(COLLECTIONS.assessmentSubmissions).doc(docId);
  const resultRef = db.collection(COLLECTIONS.assessmentResults).doc(docId);

  if (params.action === "return_for_revision") {
    await submissionRef.set(
      {
        assessmentId: params.assessmentId,
        studentId: params.studentId,
        classGroupId: assessment.classGroupId,
        status: "returned_for_revision",
        returnReason: params.returnReason || params.publicFeedback || "Revision requested",
        updatedAt: nowTimestamp(),
      },
      { merge: true }
    );

    await writeAuditLog({
      action: "submission.returned",
      actorUid: params.actorUid,
      actorRole: params.actorRole,
      targetCollection: COLLECTIONS.assessmentSubmissions,
      targetId: docId,
      summary: `Returned submission for revision on "${assessment.title}"`,
      metadata: { studentId: params.studentId, assessmentId: params.assessmentId },
    });

    await createInAppNotification({
      recipientUid: params.studentId,
      type: "submission.returned",
      title: "Submission Returned for Revision",
      message: `Your submission for "${assessment.title}" was returned for revision.`,
      relatedEntityType: "assessment",
      relatedEntityId: params.assessmentId,
    }).catch(() => undefined);

    return { result: null, submissionStatus: "returned_for_revision" };
  }

  const [policy, rubric] = await Promise.all([
    getGradingPolicy(),
    getRubricByAssessmentId(params.assessmentId),
  ]);

  let rawScore: number;
  let percentageScore: number;

  if (rubric && rubric.criteria.length > 0 && params.rubricScores.length > 0) {
    const computed = calculateRubricScore(
      rubric.criteria,
      params.rubricScores,
      assessment.maxScore,
      policy.decimalPrecision
    );
    rawScore = computed.rawScore;
    percentageScore = computed.percentageScore;
  } else {
    if (typeof params.rawScore !== "number") {
      throw new Error("A numeric score or complete rubric evaluation is required");
    }
    if (params.rawScore < 0 || params.rawScore > assessment.maxScore) {
      throw new Error(`Score must be between 0 and ${assessment.maxScore}`);
    }
    rawScore = roundScore(params.rawScore, policy.decimalPrecision);
    percentageScore = roundScore(
      (rawScore / assessment.maxScore) * 100,
      policy.decimalPrecision
    );
  }

  const band = resolvePerformanceBand(percentageScore, policy);
  const passed = rawScore >= assessment.passingScore && band.passed;
  const now = nowTimestamp();
  const nowIso = new Date().toISOString();
  const nextStatus = params.action === "publish" ? "published" : "draft";

  // Preserve immutable grading & feedback history (never overwrite prior grades destructively)
  const existingResultSnap = await resultRef.get();
  const existingHistory = Array.isArray(existingResultSnap.data()?.gradingHistory)
    ? (existingResultSnap.data()?.gradingHistory as NonNullable<
        AssessmentResultDocument["gradingHistory"]
      >)
    : [];
  const nextGradingHistory = [
    ...existingHistory,
    {
      versionNumber: existingHistory.length + 1,
      action: params.action,
      rawScore,
      maxScore: assessment.maxScore,
      percentageScore,
      performanceLabel: band.label,
      passed,
      publicFeedback: params.publicFeedback,
      evaluatedByUid: params.actorUid,
      evaluatedAt: nowIso,
    },
  ];

  await resultRef.set(
    {
      assessmentId: params.assessmentId,
      studentId: params.studentId,
      programId: assessment.programId,
      academicLevelId: assessment.academicLevelId,
      curriculumVersionId: assessment.curriculumVersionId,
      subjectId: assessment.subjectId,
      classGroupId: assessment.classGroupId,
      teacherId: assessment.teacherId ?? params.actorUid,
      rawScore,
      maxScore: assessment.maxScore,
      percentageScore,
      performanceLabel: band.label,
      passed,
      rubricScores: params.rubricScores,
      publicFeedback: params.publicFeedback,
      privateTeacherNotes: params.privateTeacherNotes,
      status: nextStatus,
      gradingHistory: nextGradingHistory,
      evaluatedAt: now,
      publishedAt: nextStatus === "published" ? now : null,
      publishedByUid: nextStatus === "published" ? params.actorUid : null,
      updatedAt: now,
    },
    { merge: true }
  );

  await submissionRef.set(
    {
      assessmentId: params.assessmentId,
      studentId: params.studentId,
      classGroupId: assessment.classGroupId,
      status: nextStatus === "published" ? "evaluated" : "under_review",
      updatedAt: now,
    },
    { merge: true }
  );

  if (assessment.classGroupId) {
    await recalculateStudentGradebookRecord({
      classGroupId: assessment.classGroupId,
      studentId: params.studentId,
      teacherId: assessment.teacherId ?? params.actorUid,
      programId: assessment.programId,
      academicLevelId: assessment.academicLevelId,
      policy,
    });
  }

  await writeAuditLog({
    action: nextStatus === "published" ? "grade.published" : "evaluation.saved",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.assessmentResults,
    targetId: docId,
    summary:
      nextStatus === "published"
        ? `Published grade (${percentageScore}%) for "${assessment.title}"`
        : `Saved draft evaluation for "${assessment.title}"`,
    metadata: {
      studentId: params.studentId,
      assessmentId: params.assessmentId,
      rawScore,
      percentageScore,
      status: nextStatus,
    },
  });

  if (nextStatus === "published") {
    await createInAppNotification({
      recipientUid: params.studentId,
      type: "grade.published",
      title: "Assessment Grade Published",
      message: `Your evaluation for "${assessment.title}" is now available (${percentageScore}% — ${band.label}).`,
      relatedEntityType: "assessment",
      relatedEntityId: params.assessmentId,
    }).catch(() => undefined);
  }

  const finalSnap = await resultRef.get();
  return {
    result: mapResult(finalSnap.id, finalSnap.data() ?? {}),
    submissionStatus: nextStatus === "published" ? "evaluated" : "under_review",
  };
}

export async function listGradebookRecords(filters?: {
  classGroupId?: string;
  teacherId?: string;
  studentId?: string;
}): Promise<GradebookRecordDocument[]> {
  const db = getAdminDb();
  const snap = await db.collection(COLLECTIONS.gradebookRecords).limit(300).get();
  let items: GradebookRecordDocument[] = snap.docs.map((doc) => {
    const d = doc.data();
    return {
      id: doc.id,
      classGroupId: String(d.classGroupId ?? ""),
      studentId: String(d.studentId ?? ""),
      teacherId: String(d.teacherId ?? ""),
      programId: String(d.programId ?? ""),
      academicLevelId: (d.academicLevelId as AcademicLevelId) ?? "initiation",
      weightedPercentage:
        typeof d.weightedPercentage === "number" ? d.weightedPercentage : null,
      performanceLabel:
        typeof d.performanceLabel === "string" ? d.performanceLabel : null,
      passed: typeof d.passed === "boolean" ? d.passed : null,
      isComplete: Boolean(d.isComplete),
      completedAssessmentCount: Number(d.completedAssessmentCount ?? 0),
      totalAssessmentCount: Number(d.totalAssessmentCount ?? 0),
      updatedAt: toIsoString(d.updatedAt) ?? "",
    };
  });

  if (filters?.classGroupId)
    items = items.filter((r) => r.classGroupId === filters.classGroupId);
  if (filters?.teacherId) items = items.filter((r) => r.teacherId === filters.teacherId);
  if (filters?.studentId) items = items.filter((r) => r.studentId === filters.studentId);
  return items;
}
