import { getAdminDb } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { nowTimestamp, toIsoString } from "@/lib/firebase/timestamps";
import type { UserRole } from "@/lib/auth/roles";
import type { AcademicLevelId } from "@/lib/db/models";
import type {
  CertificateDocument,
  CertificatePolicyDocument,
  CertificateSignatory,
  CertificateSnapshotV1,
  CertificateStatus,
  CredentialCategory,
  OfficialAcademicTranscript,
  PublicCertificateVerificationResult,
} from "@/lib/db/certificates-models";
import {
  DEFAULT_CERTIFICATE_POLICY,
  assembleOfficialTranscript,
  buildCertificateDedupKey,
  buildCertificateNumber,
  buildPublicVerificationPayload,
  computeSnapshotIntegrityHash,
  evaluateCredentialEligibility,
  evaluateFinancialClearanceGate,
  generateVerificationCode,
} from "@/lib/certificates/certificates-engine";
import { DomainError } from "@/lib/db/errors";
import { writeAuditLog } from "./audit-logs.repository";
import { createInAppNotification } from "./notifications.repository";
import { getStudentById } from "./students.repository";
import { listAcademicLevels, listPrograms } from "./catalog.repository";
import { listAssessmentResults } from "./assessments.repository";
import { listAttendance } from "./attendance.repository";
import { listClassAssignments } from "./classes.repository";
import { getCourseById } from "./courses.repository";
import type {
  AcademicProgressionRequestDocument,
  GradebookRecordDocument,
  StudentCompetencyProgressDocument,
} from "@/lib/db/assessment-models";

const CERT_POLICY_DOC_ID = "certificatePolicy";

// -----------------------------------------------------------------------------
// 1. Certificate Policy (`institutionConfig/certificatePolicy`)
// -----------------------------------------------------------------------------

export async function getCertificatePolicy(): Promise<CertificatePolicyDocument> {
  const db = getAdminDb();
  const snap = await db
    .collection(COLLECTIONS.institutionConfig)
    .doc(CERT_POLICY_DOC_ID)
    .get();
  if (!snap.exists) return DEFAULT_CERTIFICATE_POLICY;
  const d = snap.data() ?? {};
  return {
    id: CERT_POLICY_DOC_ID,
    signatories: Array.isArray(d.signatories)
      ? (d.signatories as CertificateSignatory[])
      : DEFAULT_CERTIFICATE_POLICY.signatories,
    financialClearancePolicy:
      d.financialClearancePolicy === "none" ||
      d.financialClearancePolicy === "require_director_override"
        ? d.financialClearancePolicy
        : "warn_admin",
    defaultLanguage: d.defaultLanguage === "en" ? "en" : "es",
    institutionalSealText: String(
      d.institutionalSealText ?? DEFAULT_CERTIFICATE_POLICY.institutionalSealText
    ),
    updatedAt: toIsoString(d.updatedAt) ?? "",
    updatedByUid: typeof d.updatedByUid === "string" ? d.updatedByUid : null,
  };
}

export async function updateCertificatePolicy(params: {
  actorUid: string;
  actorRole: UserRole;
  policy: Omit<CertificatePolicyDocument, "id" | "updatedAt" | "updatedByUid">;
}): Promise<CertificatePolicyDocument> {
  const db = getAdminDb();
  await db
    .collection(COLLECTIONS.institutionConfig)
    .doc(CERT_POLICY_DOC_ID)
    .set(
      {
        ...params.policy,
        updatedAt: nowTimestamp(),
        updatedByUid: params.actorUid,
      },
      { merge: true }
    );

  await writeAuditLog({
    action: "certificate_policy.updated",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.institutionConfig,
    targetId: CERT_POLICY_DOC_ID,
    summary: "Updated institutional certificate signatories and issuance policy",
    metadata: {
      signatoryCount: params.policy.signatories.length,
      financialClearancePolicy: params.policy.financialClearancePolicy,
    },
  });

  return getCertificatePolicy();
}

// -----------------------------------------------------------------------------
// 2. Certificate Mapping & Queries
// -----------------------------------------------------------------------------

function mapCertificate(
  id: string,
  d: Record<string, unknown>
): CertificateDocument {
  return {
    id,
    certificateNumber: String(d.certificateNumber ?? ""),
    verificationCode: String(d.verificationCode ?? ""),
    integrityHash: String(d.integrityHash ?? ""),
    credentialCategory:
      (d.credentialCategory as CredentialCategory) ??
      "level_completion_certificate",
    studentId: String(d.studentId ?? ""),
    programId: typeof d.programId === "string" ? d.programId : null,
    academicLevelId: (d.academicLevelId as AcademicLevelId) ?? null,
    academicPeriodId:
      typeof d.academicPeriodId === "string" ? d.academicPeriodId : null,
    courseId: typeof d.courseId === "string" ? d.courseId : null,
    sourceProgressionRequestId:
      typeof d.sourceProgressionRequestId === "string"
        ? d.sourceProgressionRequestId
        : null,
    dedupKey: String(d.dedupKey ?? ""),
    snapshot: d.snapshot as CertificateSnapshotV1,
    status: (d.status as CertificateStatus) ?? "valid",
    replacesCertificateId:
      typeof d.replacesCertificateId === "string"
        ? d.replacesCertificateId
        : null,
    replacedByCertificateId:
      typeof d.replacedByCertificateId === "string"
        ? d.replacedByCertificateId
        : null,
    financialOverrideApproved: Boolean(d.financialOverrideApproved),
    financialOverrideReason:
      typeof d.financialOverrideReason === "string"
        ? d.financialOverrideReason
        : null,
    issuedByUid: String(d.issuedByUid ?? ""),
    issuedAt: toIsoString(d.issuedAt) ?? "",
    revokedByUid: typeof d.revokedByUid === "string" ? d.revokedByUid : null,
    revokedAt: toIsoString(d.revokedAt),
    revocationReason:
      typeof d.revocationReason === "string" ? d.revocationReason : null,
    createdAt: toIsoString(d.createdAt) ?? "",
    updatedAt: toIsoString(d.updatedAt) ?? "",
  };
}

export async function listCertificates(filters?: {
  studentId?: string;
  credentialCategory?: CredentialCategory;
  status?: CertificateStatus;
  programId?: string;
}): Promise<CertificateDocument[]> {
  const db = getAdminDb();
  let q: FirebaseFirestore.Query = db.collection(COLLECTIONS.certificates);
  if (filters?.studentId) q = q.where("studentId", "==", filters.studentId);
  if (filters?.credentialCategory) {
    q = q.where("credentialCategory", "==", filters.credentialCategory);
  }
  if (filters?.status) q = q.where("status", "==", filters.status);
  if (filters?.programId) q = q.where("programId", "==", filters.programId);

  const snap = await q.limit(250).get();
  return snap.docs
    .map((doc) => mapCertificate(doc.id, doc.data()))
    .sort((a, b) => b.issuedAt.localeCompare(a.issuedAt));
}

export async function getCertificateById(
  id: string
): Promise<CertificateDocument | null> {
  const db = getAdminDb();
  const snap = await db.collection(COLLECTIONS.certificates).doc(id).get();
  if (!snap.exists) return null;
  return mapCertificate(snap.id, snap.data() ?? {});
}

export async function lookupPublicCertificateByCode(
  verificationCode: string
): Promise<PublicCertificateVerificationResult | null> {
  const normalized = verificationCode.trim().toUpperCase();
  const db = getAdminDb();
  const snap = await db
    .collection(COLLECTIONS.certificates)
    .where("verificationCode", "==", normalized)
    .limit(1)
    .get();
  if (snap.empty) return null;
  const cert = mapCertificate(snap.docs[0].id, snap.docs[0].data());
  return buildPublicVerificationPayload(cert);
}

// -----------------------------------------------------------------------------
// 3. Eligibility Check (Academic Separate from Financial)
// -----------------------------------------------------------------------------

export async function checkStudentCredentialEligibility(params: {
  studentId: string;
  credentialCategory: CredentialCategory;
  programId: string | null;
  academicLevelId: AcademicLevelId | null;
  courseId: string | null;
  recognitionNoteEn?: string | null;
  recognitionNoteEs?: string | null;
}): Promise<{
  academicEligible: boolean;
  missingRequirements: string[];
  sourceProgressionRequestId: string | null;
  financialStatus: {
    hasOverdueInvoices: boolean;
    outstandingBalanceCents: number;
    policy: CertificatePolicyDocument["financialClearancePolicy"];
  };
}> {
  const student = await getStudentById(params.studentId);
  if (!student) {
    throw new DomainError("STUDENT_NOT_FOUND", "Student not found", 404);
  }

  const db = getAdminDb();
  const [
    policy,
    enrollSnap,
    progReqSnap,
    gradebookSnap,
    courseProgSnap,
    classAssignments,
    billingSnap,
    overdueInvSnap,
  ] = await Promise.all([
    getCertificatePolicy(),
    db
      .collection(COLLECTIONS.enrollments)
      .where("studentId", "==", student.id)
      .limit(30)
      .get(),
    db
      .collection(COLLECTIONS.academicProgressionRequests)
      .where("studentId", "==", student.id)
      .limit(30)
      .get(),
    db
      .collection(COLLECTIONS.gradebookRecords)
      .where("studentId", "==", student.id)
      .limit(30)
      .get(),
    params.courseId
      ? db
          .collection(COLLECTIONS.studentCourseProgress)
          .doc(`${params.courseId}_${student.id}`)
          .get()
      : Promise.resolve(null),
    listClassAssignments({ studentId: student.id }),
    db.collection(COLLECTIONS.billingAccounts).doc(student.id).get(),
    db
      .collection(COLLECTIONS.invoices)
      .where("studentId", "==", student.id)
      .where("status", "==", "overdue")
      .limit(5)
      .get(),
  ]);

  const enrollments = enrollSnap.docs.map((d) => d.data());
  const hasProgramEnrollment = params.programId
    ? enrollments.some((e) => String(e.programId ?? "") === params.programId) ||
      student.academicProgramIds.includes(params.programId)
    : enrollments.length > 0;

  const approvedProgression = progReqSnap.docs.find((d) => {
    const data = d.data();
    const matchProgram =
      !params.programId || String(data.programId ?? "") === params.programId;
    const matchLevel =
      !params.academicLevelId ||
      String(data.fromAcademicLevelId ?? "") === params.academicLevelId;
    return data.status === "approved" && matchProgram && matchLevel;
  });

  const hasPassingPublishedFinalGrade = gradebookSnap.docs.some((d) => {
    const data = d.data();
    const matchProgram =
      !params.programId || String(data.programId ?? "") === params.programId;
    const matchLevel =
      !params.academicLevelId ||
      String(data.academicLevelId ?? "") === params.academicLevelId;
    return Boolean(data.isComplete) && Boolean(data.passed) && matchProgram && matchLevel;
  });

  const hasCompletedDigitalCourse = Boolean(
    courseProgSnap && courseProgSnap.exists && courseProgSnap.data()?.isCompleted
  );

  const studentDocSnap = await db
    .collection(COLLECTIONS.students)
    .doc(student.id)
    .get();
  const lifecycleStatus = String(
    studentDocSnap.data()?.lifecycleStatus ?? student.enrollmentStatus ?? "active"
  );

  const hasActiveOrHistoricalParticipation =
    enrollments.length > 0 || classAssignments.length > 0;

  const hasRecognitionBasis =
    hasPassingPublishedFinalGrade ||
    Boolean(params.recognitionNoteEn?.trim() && params.recognitionNoteEs?.trim());

  const evalResult = evaluateCredentialEligibility({
    credentialCategory: params.credentialCategory,
    programId: params.programId,
    academicLevelId: params.academicLevelId,
    courseId: params.courseId,
    hasProgramEnrollment,
    hasApprovedLevelProgression: Boolean(approvedProgression),
    hasPassingPublishedFinalGrade,
    hasCompletedDigitalCourse,
    studentLifecycleStatus: lifecycleStatus,
    hasActiveOrHistoricalParticipation,
    hasRecognitionBasis,
  });

  const outstandingBalanceCents = billingSnap.exists
    ? Number(billingSnap.data()?.outstandingBalanceCents ?? 0)
    : 0;

  return {
    academicEligible: evalResult.eligible,
    missingRequirements: evalResult.missingRequirements,
    sourceProgressionRequestId: approvedProgression?.id ?? null,
    financialStatus: {
      hasOverdueInvoices: !overdueInvSnap.empty,
      outstandingBalanceCents,
      policy: policy.financialClearancePolicy,
    },
  };
}

// -----------------------------------------------------------------------------
// 4. Issuance, Revocation & Re-Issuance
// -----------------------------------------------------------------------------

export async function issueCertificateAuthorized(params: {
  studentId: string;
  credentialCategory: CredentialCategory;
  programId: string | null;
  academicLevelId: AcademicLevelId | null;
  academicPeriodId: string | null;
  courseId: string | null;
  completionDate: string;
  recognitionNoteEn: string | null;
  recognitionNoteEs: string | null;
  financialOverrideReason: string | null;
  actorUid: string;
  actorRole: UserRole;
}): Promise<{ certificate: CertificateDocument; financialWarning: string | null }> {
  const [student, policy, programs, levels, course, eligibility] =
    await Promise.all([
      getStudentById(params.studentId),
      getCertificatePolicy(),
      listPrograms(),
      listAcademicLevels(),
      params.courseId ? getCourseById(params.courseId) : Promise.resolve(null),
      checkStudentCredentialEligibility(params),
    ]);

  if (!student) throw new DomainError("STUDENT_NOT_FOUND", "Student not found", 404);
  if (!eligibility.academicEligible) {
    throw new DomainError(
      "ACADEMIC_ELIGIBILITY_FAILED",
      `Academic eligibility requirements not met: ${eligibility.missingRequirements.join("; ")}`,
      400
    );
  }

  const finGate = evaluateFinancialClearanceGate({
    policy: policy.financialClearancePolicy,
    hasOverdueInvoices: eligibility.financialStatus.hasOverdueInvoices,
    outstandingBalanceCents: eligibility.financialStatus.outstandingBalanceCents,
    overrideReason: params.financialOverrideReason,
    actorRole: params.actorRole,
  });
  if (!finGate.canProceed) {
    throw new DomainError(
      "FINANCIAL_OVERRIDE_REQUIRED",
      finGate.error ?? "Director financial override required",
      409
    );
  }

  const program = params.programId
    ? programs.find((p) => p.id === params.programId) ?? null
    : null;
  const level = params.academicLevelId
    ? levels.find((l) => l.id === params.academicLevelId) ?? null
    : null;

  const db = getAdminDb();
  const dedupKey = buildCertificateDedupKey({
    studentId: student.id,
    credentialCategory: params.credentialCategory,
    programId: params.programId,
    academicLevelId: params.academicLevelId,
    courseId: params.courseId,
    academicPeriodId: params.academicPeriodId,
  });

  const ref = db.collection(COLLECTIONS.certificates).doc();
  const issuedDate = new Date().toISOString().slice(0, 10);
  const verificationCode = generateVerificationCode();
  const certificateNumber = buildCertificateNumber(
    params.credentialCategory,
    new Date().getFullYear(),
    ref.id
  );

  const snapshot: CertificateSnapshotV1 = {
    schemaVersion: 1,
    academicLevelId: params.academicLevelId,
    academicLevelNameEn: level?.name.en ?? null,
    academicLevelNameEs: level?.name.es ?? null,
    certificateNumber,
    completionDate: params.completionDate,
    courseTitleEn: course?.title.en ?? null,
    courseTitleEs: course?.title.es ?? null,
    credentialCategory: params.credentialCategory,
    curriculumVersionNumber: course?.publishedVersionNumber ?? null,
    institutionLocation: "New Jersey, United States",
    institutionName: "RENACER MUSIC ACADEMY",
    issuedDate,
    programId: params.programId,
    programNameEn: program?.name.en ?? null,
    programNameEs: program?.name.es ?? null,
    recognitionNoteEn: params.recognitionNoteEn,
    recognitionNoteEs: params.recognitionNoteEs,
    recipientFullName: student.fullName,
    signatories: policy.signatories,
    verificationCode,
  };

  const integrityHash = computeSnapshotIntegrityHash(snapshot);
  const now = nowTimestamp();

  await db.runTransaction(async (tx) => {
    const existingSnap = await tx.get(
      db
        .collection(COLLECTIONS.certificates)
        .where("dedupKey", "==", dedupKey)
        .where("status", "==", "valid")
        .limit(1)
    );
    if (!existingSnap.empty) {
      throw new DomainError(
        "DUPLICATE_CERTIFICATE",
        "A valid certificate of this category already exists for this student and academic target. Use Re-issue if replacing.",
        409
      );
    }

    tx.set(ref, {
      certificateNumber,
      verificationCode,
      integrityHash,
      credentialCategory: params.credentialCategory,
      studentId: student.id,
      programId: params.programId,
      academicLevelId: params.academicLevelId,
      academicPeriodId: params.academicPeriodId,
      courseId: params.courseId,
      sourceProgressionRequestId: eligibility.sourceProgressionRequestId,
      dedupKey,
      snapshot,
      status: "valid",
      replacesCertificateId: null,
      replacedByCertificateId: null,
      financialOverrideApproved: finGate.overrideApplied,
      financialOverrideReason: finGate.overrideApplied
        ? params.financialOverrideReason
        : null,
      issuedByUid: params.actorUid,
      issuedAt: now,
      revokedByUid: null,
      revokedAt: null,
      revocationReason: null,
      createdAt: now,
      updatedAt: now,
    });
  });

  if (finGate.overrideApplied) {
    await writeAuditLog({
      action: "certificate.financial_override_approved",
      actorUid: params.actorUid,
      actorRole: params.actorRole,
      targetCollection: COLLECTIONS.certificates,
      targetId: ref.id,
      summary: `Approved financial clearance override for certificate ${certificateNumber}`,
      metadata: { studentId: student.id, reason: params.financialOverrideReason },
    });
  }

  await writeAuditLog({
    action: "certificate.issued",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.certificates,
    targetId: ref.id,
    summary: `Issued ${params.credentialCategory} (${certificateNumber}) to ${student.fullName}`,
    metadata: {
      studentId: student.id,
      verificationCode,
      credentialCategory: params.credentialCategory,
    },
  });

  await createInAppNotification({
    idempotencyKey: `cert_issued_${ref.id}`,
    recipientUid: student.userId || student.id,
    category: "academic",
    type: "institutional.certificate_issued",
    title: "Official Certificate Issued",
    message: `Your official ${snapshot.credentialCategory.replace(/_/g, " ")} (${certificateNumber}) is now available in your portal.`,
    relatedEntityType: "certificates",
    relatedEntityId: ref.id,
  }).catch(() => undefined);

  const created = (await getCertificateById(ref.id))!;
  return { certificate: created, financialWarning: finGate.warning };
}

export async function revokeOrReissueCertificateAuthorized(params: {
  certificateId: string;
  action: "revoke" | "reissue";
  reason: string;
  actorUid: string;
  actorRole: UserRole;
}): Promise<{ certificate: CertificateDocument; newCertificate?: CertificateDocument }> {
  const existing = await getCertificateById(params.certificateId);
  if (!existing) {
    throw new DomainError("CERTIFICATE_NOT_FOUND", "Certificate not found", 404);
  }
  if (existing.status !== "valid") {
    throw new DomainError(
      "CERTIFICATE_NOT_VALID",
      `Cannot ${params.action} a certificate with status "${existing.status}"`,
      400
    );
  }

  const db = getAdminDb();
  const existingRef = db.collection(COLLECTIONS.certificates).doc(existing.id);
  const now = nowTimestamp();

  if (params.action === "revoke") {
    await existingRef.update({
      status: "revoked",
      revokedByUid: params.actorUid,
      revokedAt: now,
      revocationReason: params.reason,
      updatedAt: now,
    });

    await writeAuditLog({
      action: "certificate.revoked",
      actorUid: params.actorUid,
      actorRole: params.actorRole,
      targetCollection: COLLECTIONS.certificates,
      targetId: existing.id,
      summary: `Revoked certificate ${existing.certificateNumber}`,
      metadata: { reason: params.reason, verificationCode: existing.verificationCode },
    });

    return { certificate: (await getCertificateById(existing.id))! };
  }

  // Re-issue: supersede old record & create new immutable snapshot + hash
  const policy = await getCertificatePolicy();
  const newRef = db.collection(COLLECTIONS.certificates).doc();
  const newVerificationCode = generateVerificationCode();
  const newIssuedDate = new Date().toISOString().slice(0, 10);
  const newCertNumber = buildCertificateNumber(
    existing.credentialCategory,
    new Date().getFullYear(),
    newRef.id
  );

  const newSnapshot: CertificateSnapshotV1 = {
    ...existing.snapshot,
    certificateNumber: newCertNumber,
    verificationCode: newVerificationCode,
    issuedDate: newIssuedDate,
    signatories: policy.signatories,
  };
  const newHash = computeSnapshotIntegrityHash(newSnapshot);

  await db.runTransaction(async (tx) => {
    tx.update(existingRef, {
      status: "superseded",
      replacedByCertificateId: newRef.id,
      revocationReason: params.reason,
      updatedAt: now,
    });

    tx.set(newRef, {
      ...existing,
      id: newRef.id,
      certificateNumber: newCertNumber,
      verificationCode: newVerificationCode,
      integrityHash: newHash,
      snapshot: newSnapshot,
      status: "valid",
      replacesCertificateId: existing.id,
      replacedByCertificateId: null,
      issuedByUid: params.actorUid,
      issuedAt: now,
      revokedByUid: null,
      revokedAt: null,
      revocationReason: null,
      createdAt: now,
      updatedAt: now,
    });
  });

  await writeAuditLog({
    action: "certificate.reissued",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.certificates,
    targetId: newRef.id,
    summary: `Re-issued certificate ${newCertNumber} superseding ${existing.certificateNumber}`,
    metadata: { replacesCertificateId: existing.id, reason: params.reason },
  });

  return {
    certificate: (await getCertificateById(existing.id))!,
    newCertificate: (await getCertificateById(newRef.id))!,
  };
}

// -----------------------------------------------------------------------------
// 5. Official Bilingual Academic Transcript
// -----------------------------------------------------------------------------

export async function buildStudentOfficialTranscript(
  studentId: string
): Promise<OfficialAcademicTranscript> {
  const student = await getStudentById(studentId);
  if (!student) throw new DomainError("STUDENT_NOT_FOUND", "Student not found", 404);

  const db = getAdminDb();
  const [
    programs,
    levels,
    enrollSnap,
    results,
    gradebookSnap,
    compSnap,
    attendance,
    progReqSnap,
    certificates,
    studentDocSnap,
  ] = await Promise.all([
    listPrograms(),
    listAcademicLevels(),
    db
      .collection(COLLECTIONS.enrollments)
      .where("studentId", "==", student.id)
      .limit(50)
      .get(),
    listAssessmentResults({ studentId: student.id, status: "published" }),
    db
      .collection(COLLECTIONS.gradebookRecords)
      .where("studentId", "==", student.id)
      .limit(50)
      .get(),
    db
      .collection(COLLECTIONS.studentCompetencyProgress)
      .where("studentId", "==", student.id)
      .limit(100)
      .get(),
    listAttendance({ studentId: student.id }),
    db
      .collection(COLLECTIONS.academicProgressionRequests)
      .where("studentId", "==", student.id)
      .limit(30)
      .get(),
    listCertificates({ studentId: student.id }),
    db.collection(COLLECTIONS.students).doc(student.id).get(),
  ]);

  const progMap = new Map(programs.map((p) => [p.id, p]));
  const levelMap = new Map(levels.map((l) => [l.id, l]));

  const enrollments = enrollSnap.docs.map((doc) => {
    const d = doc.data();
    const pid = String(d.programId ?? "");
    const lid = (d.academicLevelId as AcademicLevelId) ?? "initiation";
    const p = progMap.get(pid);
    const l = levelMap.get(lid);
    return {
      enrollmentId: doc.id,
      programId: pid,
      programName: p ? p.name : { en: pid, es: pid },
      academicLevelId: lid,
      academicLevelName: l ? l.name : { en: lid, es: lid },
      academicPeriodId: String(d.academicPeriodId ?? ""),
      modality: String(d.modality ?? "in_person"),
      enrollmentStatus: String(d.enrollmentStatus ?? "pending"),
      enrollmentDate: String(d.enrollmentDate ?? ""),
    };
  });

  const gradebookRecords: GradebookRecordDocument[] = gradebookSnap.docs.map(
    (doc) => {
      const d = doc.data();
      return {
        id: doc.id,
        classGroupId: String(d.classGroupId ?? ""),
        studentId: student.id,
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
    }
  );

  const competencies: StudentCompetencyProgressDocument[] = compSnap.docs.map(
    (doc) => {
      const d = doc.data();
      return {
        id: doc.id,
        studentId: student.id,
        programId: String(d.programId ?? ""),
        academicLevelId: (d.academicLevelId as AcademicLevelId) ?? "initiation",
        curriculumVersionId:
          typeof d.curriculumVersionId === "string" ? d.curriculumVersionId : null,
        subjectId: typeof d.subjectId === "string" ? d.subjectId : null,
        competencyId: String(d.competencyId ?? ""),
        teacherId: String(d.teacherId ?? ""),
        assessmentId: typeof d.assessmentId === "string" ? d.assessmentId : null,
        state:
          (d.state as StudentCompetencyProgressDocument["state"]) ?? "developing",
        evidence: String(d.evidence ?? ""),
        feedback: String(d.feedback ?? ""),
        evaluatedAt: toIsoString(d.evaluatedAt) ?? "",
        createdAt: toIsoString(d.createdAt) ?? "",
      };
    }
  );

  const progressionRequests: AcademicProgressionRequestDocument[] =
    progReqSnap.docs.map((doc) => {
      const d = doc.data();
      return {
        id: doc.id,
        studentId: student.id,
        programId: String(d.programId ?? ""),
        fromAcademicLevelId:
          (d.fromAcademicLevelId as AcademicLevelId) ?? "initiation",
        toAcademicLevelId:
          (d.toAcademicLevelId as AcademicLevelId) ?? "beginner",
        curriculumVersionId:
          typeof d.curriculumVersionId === "string"
            ? d.curriculumVersionId
            : null,
        status:
          (d.status as AcademicProgressionRequestDocument["status"]) ??
          "under_review",
        eligibilitySummary: {
          requiredSubjectsCompleted: Boolean(
            (d.eligibilitySummary as Record<string, unknown> | undefined)
              ?.requiredSubjectsCompleted
          ),
          requiredCompetenciesEvaluated: Boolean(
            (d.eligibilitySummary as Record<string, unknown> | undefined)
              ?.requiredCompetenciesEvaluated
          ),
          minimumThresholdMet: Boolean(
            (d.eligibilitySummary as Record<string, unknown> | undefined)
              ?.minimumThresholdMet
          ),
          averagePercentage:
            typeof (d.eligibilitySummary as Record<string, unknown> | undefined)
              ?.averagePercentage === "number"
              ? Number(
                  (d.eligibilitySummary as Record<string, unknown>)
                    .averagePercentage
                )
              : null,
        },
        recommendationNotes: String(d.recommendationNotes ?? ""),
        requestedByUid: String(d.requestedByUid ?? ""),
        requestedAt: toIsoString(d.requestedAt) ?? "",
        decisionNotes: String(d.decisionNotes ?? ""),
        decidedByUid:
          typeof d.decidedByUid === "string" ? d.decidedByUid : null,
        decidedAt: toIsoString(d.decidedAt),
        updatedAt: toIsoString(d.updatedAt) ?? "",
      };
    });

  return assembleOfficialTranscript({
    student: {
      studentCode: student.studentCode,
      fullName: student.fullName,
      lifecycleStatus: String(
        studentDocSnap.data()?.lifecycleStatus ?? student.enrollmentStatus
      ),
      preferredLanguage: student.preferredLanguage,
    },
    enrollments,
    results,
    gradebookRecords,
    competencies,
    attendance,
    progressionRequests,
    certificates,
  });
}
