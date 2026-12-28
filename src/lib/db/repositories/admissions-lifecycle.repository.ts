import { getAdminDb } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { nowTimestamp, toIsoString } from "@/lib/firebase/timestamps";
import type { UserRole } from "@/lib/auth/roles";
import type { AcademicLevelId, Modality } from "@/lib/db/models";
import {
  ONBOARDING_TASK_KEYS,
  type AdmissionDocumentRecord,
  type AdmissionDocumentStatus,
  type AdmissionDocumentType,
  type AdmissionInterviewDocument,
  type AdmissionStatusHistoryDocument,
  type AdmissionsSettingsDocument,
  type ApplicationDocument,
  type ApplicationStatus,
  type GuardianRelationshipDocument,
  type OnboardingTaskKey,
  type OnboardingTaskState,
  type StudentLifecycleEventDocument,
  type StudentLifecycleStatus,
  type StudentOnboardingDocument,
} from "@/lib/db/admissions-lifecycle-models";
import {
  DEFAULT_MANDATORY_ONBOARDING_TASKS,
  buildDuplicateApplicationKey,
  computeOnboardingProgress,
  isMinorApplicant,
  isValidApplicationTransition,
  isValidStudentLifecycleTransition,
  validateB2VerifiedMetadata,
  validateDocumentUploadPolicy,
} from "@/lib/admissions/lifecycle-engine";
import { getTuitionPlanById } from "./finance.repository";
import { writeAuditLog } from "./audit-logs.repository";
import { createInAppNotification } from "./notifications.repository";
import {
  buildAdmissionDocumentStorageKey,
  createSignedB2DownloadUrl,
  createSignedB2UploadUrl,
  verifyB2ObjectExists,
} from "@/lib/storage/b2-storage";

const ADMISSIONS_SETTINGS_DOC_ID = "default";

const TASK_LABELS: Record<OnboardingTaskKey, string> = {
  application_accepted: "Application Accepted",
  student_account_created: "Student Account Created / Linked",
  student_profile_completed: "Student Profile Completed",
  guardian_verified: "Guardian Relationship Verified",
  documents_approved: "Required Documents Approved",
  tuition_plan_assigned: "Tuition Plan Assigned",
  billing_account_created: "Financial Billing Account Created",
  enrollment_confirmed: "Enrollment Confirmed",
  academic_period_assigned: "Academic Period Assigned",
  program_assigned: "Academic Program Assigned",
  class_assigned: "Class Group Assigned",
  initial_orientation_completed: "Initial Orientation Completed",
};

function mapApplication(
  id: string,
  d: Record<string, unknown>
): ApplicationDocument {
  return {
    id,
    trackingCode: String(d.trackingCode ?? `RMA-APP-${id.slice(0, 6).toUpperCase()}`),
    duplicateKey: String(d.duplicateKey ?? ""),
    fullLegalName: String(d.fullLegalName ?? d.applicantName ?? ""),
    preferredName: String(d.preferredName ?? ""),
    dateOfBirth: String(d.dateOfBirth ?? ""),
    isMinor: Boolean(d.isMinor),
    email: String(d.email ?? ""),
    phone: String(d.phone ?? ""),
    residentialAddress: String(d.residentialAddress ?? ""),
    country: String(d.country ?? ""),
    preferredLanguage: d.preferredLanguage === "en" ? "en" : "es",
    programId: String(d.programId ?? ""),
    instrumentOrSpecialization: String(d.instrumentOrSpecialization ?? ""),
    preferredModality: (d.preferredModality as Modality) ?? (d.modality as Modality) ?? "in_person",
    preferredAcademicLevel:
      (d.preferredAcademicLevel as AcademicLevelId) ?? "initiation",
    previousMusicalExperience: String(
      d.previousMusicalExperience ?? d.experienceNotes ?? ""
    ),
    musicalGoals: String(d.musicalGoals ?? ""),
    preferredSchedule: String(d.preferredSchedule ?? ""),
    additionalComments: String(d.additionalComments ?? ""),
    guardian: (d.guardian as ApplicationDocument["guardian"]) ?? null,
    status: (d.status as ApplicationStatus) ?? "submitted",
    assignedReviewerUid:
      typeof d.assignedReviewerUid === "string" ? d.assignedReviewerUid : null,
    internalNotes: String(d.internalNotes ?? d.reviewNotes ?? ""),
    decisionSummary: String(d.decisionSummary ?? ""),
    decidedByUid: typeof d.decidedByUid === "string" ? d.decidedByUid : null,
    decidedAt: toIsoString(d.decidedAt),
    convertedStudentId:
      typeof d.convertedStudentId === "string" ? d.convertedStudentId : null,
    convertedEnrollmentId:
      typeof d.convertedEnrollmentId === "string"
        ? d.convertedEnrollmentId
        : null,
    submittedAt: toIsoString(d.submittedAt) ?? toIsoString(d.createdAt) ?? "",
    createdAt: toIsoString(d.createdAt) ?? "",
    updatedAt: toIsoString(d.updatedAt) ?? "",
  };
}

export async function getAdmissionsSettings(): Promise<AdmissionsSettingsDocument> {
  const db = getAdminDb();
  const snap = await db
    .collection(COLLECTIONS.admissionsSettings)
    .doc(ADMISSIONS_SETTINGS_DOC_ID)
    .get();
  if (!snap.exists) {
    return {
      id: ADMISSIONS_SETTINGS_DOC_ID,
      applicationsOpen: true,
      requirePaymentBeforeActivation: true,
      mandatoryOnboardingTasks: DEFAULT_MANDATORY_ONBOARDING_TASKS,
      auditionRequiredProgramIds: [],
      updatedAt: "",
      updatedByUid: null,
    };
  }
  const d = snap.data() ?? {};
  return {
    id: ADMISSIONS_SETTINGS_DOC_ID,
    applicationsOpen: d.applicationsOpen !== false,
    requirePaymentBeforeActivation: d.requirePaymentBeforeActivation !== false,
    mandatoryOnboardingTasks: Array.isArray(d.mandatoryOnboardingTasks)
      ? (d.mandatoryOnboardingTasks as OnboardingTaskKey[])
      : DEFAULT_MANDATORY_ONBOARDING_TASKS,
    auditionRequiredProgramIds: Array.isArray(d.auditionRequiredProgramIds)
      ? d.auditionRequiredProgramIds.map(String)
      : [],
    updatedAt: toIsoString(d.updatedAt) ?? "",
    updatedByUid: typeof d.updatedByUid === "string" ? d.updatedByUid : null,
  };
}

export async function updateAdmissionsSettings(params: {
  actorUid: string;
  actorRole: UserRole;
  settings: Omit<AdmissionsSettingsDocument, "id" | "updatedAt" | "updatedByUid">;
}): Promise<AdmissionsSettingsDocument> {
  const db = getAdminDb();
  await db
    .collection(COLLECTIONS.admissionsSettings)
    .doc(ADMISSIONS_SETTINGS_DOC_ID)
    .set(
      {
        ...params.settings,
        updatedAt: nowTimestamp(),
        updatedByUid: params.actorUid,
      },
      { merge: true }
    );

  await writeAuditLog({
    action: "admissions_settings.updated",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.admissionsSettings,
    targetId: ADMISSIONS_SETTINGS_DOC_ID,
    summary: "Updated institutional admissions settings",
    metadata: {
      applicationsOpen: params.settings.applicationsOpen,
      requirePaymentBeforeActivation:
        params.settings.requirePaymentBeforeActivation,
    },
  });

  return getAdmissionsSettings();
}

/**
 * Public admissions submission.
 * - Never creates a Firebase Auth account automatically for anonymous applicants.
 * - Prevents duplicate open applications for the same email + program.
 * - Enforces minor guardian fields & consent when applicant is under 18.
 */
export async function submitPublicApplication(input: {
  fullLegalName: string;
  preferredName: string;
  dateOfBirth: string;
  email: string;
  phone: string;
  residentialAddress: string;
  country: string;
  preferredLanguage: "es" | "en";
  programId: string;
  instrumentOrSpecialization: string;
  preferredModality: Modality;
  preferredAcademicLevel: AcademicLevelId;
  previousMusicalExperience: string;
  musicalGoals: string;
  preferredSchedule: string;
  additionalComments: string;
  guardianFullName: string;
  guardianEmail: string;
  guardianPhone: string;
  guardianRelationship: string;
  guardianConsent: boolean;
}): Promise<ApplicationDocument> {
  const settings = await getAdmissionsSettings();
  if (!settings.applicationsOpen) {
    throw new Error("Admissions applications are currently closed");
  }

  const isMinor = isMinorApplicant(input.dateOfBirth);
  if (isMinor) {
    if (
      !input.guardianFullName ||
      !input.guardianEmail ||
      !input.guardianPhone ||
      !input.guardianRelationship ||
      !input.guardianConsent
    ) {
      throw new Error(
        "Parent/guardian contact details and explicit guardian consent are required for minor applicants"
      );
    }
  }

  const db = getAdminDb();
  const duplicateKey = buildDuplicateApplicationKey(input.email, input.programId);

  const existingSnap = await db
    .collection(COLLECTIONS.admissions)
    .where("duplicateKey", "==", duplicateKey)
    .limit(5)
    .get();
  const hasOpenDuplicate = existingSnap.docs.some((doc) => {
    const st = String(doc.data().status ?? "");
    return st !== "rejected" && st !== "withdrawn" && st !== "archived";
  });
  if (hasOpenDuplicate) {
    throw new Error(
      "An active application for this email and program already exists"
    );
  }

  const ref = db.collection(COLLECTIONS.admissions).doc();
  const trackingCode = `RMA-APP-${new Date().getFullYear()}-${ref.id
    .slice(0, 6)
    .toUpperCase()}`;
  const now = nowTimestamp();

  await ref.set({
    trackingCode,
    duplicateKey,
    fullLegalName: input.fullLegalName,
    applicantName: input.fullLegalName,
    preferredName: input.preferredName,
    dateOfBirth: input.dateOfBirth,
    isMinor,
    email: input.email,
    phone: input.phone,
    residentialAddress: input.residentialAddress,
    country: input.country,
    preferredLanguage: input.preferredLanguage,
    programId: input.programId,
    instrumentOrSpecialization: input.instrumentOrSpecialization,
    preferredModality: input.preferredModality,
    modality: input.preferredModality,
    preferredAcademicLevel: input.preferredAcademicLevel,
    previousMusicalExperience: input.previousMusicalExperience,
    musicalGoals: input.musicalGoals,
    preferredSchedule: input.preferredSchedule,
    additionalComments: input.additionalComments,
    guardian: isMinor
      ? {
          fullName: input.guardianFullName,
          email: input.guardianEmail.toLowerCase(),
          phone: input.guardianPhone,
          relationship: input.guardianRelationship,
          consentGranted: input.guardianConsent,
        }
      : null,
    status: "submitted",
    assignedReviewerUid: null,
    internalNotes: "",
    decisionSummary: "",
    decidedByUid: null,
    decidedAt: null,
    convertedStudentId: null,
    convertedEnrollmentId: null,
    submittedAt: now,
    createdAt: now,
    updatedAt: now,
  });

  await db.collection(COLLECTIONS.admissionStatusHistory).add({
    applicationId: ref.id,
    fromStatus: null,
    toStatus: "submitted",
    reason: "Public admissions application submitted",
    actorUid: "public_applicant",
    createdAt: now,
  });

  await writeAuditLog({
    action: "admission.submitted",
    actorUid: "public_applicant",
    actorRole: "system",
    targetCollection: COLLECTIONS.admissions,
    targetId: ref.id,
    summary: `Public application ${trackingCode} submitted for program ${input.programId}`,
    metadata: { trackingCode, programId: input.programId, isMinor },
  });

  const snap = await ref.get();
  return mapApplication(snap.id, snap.data() ?? {});
}

/**
 * Safe public status lookup returning ONLY non-sensitive application status metadata.
 */
export async function lookupPublicApplicationStatus(
  trackingCode: string,
  email: string
): Promise<{
  trackingCode: string;
  programId: string;
  preferredModality: Modality;
  status: ApplicationStatus;
  submittedAt: string;
} | null> {
  const db = getAdminDb();
  const snap = await db
    .collection(COLLECTIONS.admissions)
    .where("trackingCode", "==", trackingCode.trim().toUpperCase())
    .limit(1)
    .get();
  if (snap.empty) return null;
  const app = mapApplication(snap.docs[0].id, snap.docs[0].data());
  if (app.email.toLowerCase() !== email.trim().toLowerCase()) return null;

  return {
    trackingCode: app.trackingCode,
    programId: app.programId,
    preferredModality: app.preferredModality,
    status: app.status,
    submittedAt: app.submittedAt,
  };
}

export async function listApplications(filters?: {
  status?: ApplicationStatus;
  programId?: string;
  limit?: number;
}): Promise<ApplicationDocument[]> {
  const db = getAdminDb();
  const snap = await db
    .collection(COLLECTIONS.admissions)
    .limit(filters?.limit ?? 250)
    .get();
  let items = snap.docs.map((doc) => mapApplication(doc.id, doc.data()));
  if (filters?.status) items = items.filter((a) => a.status === filters.status);
  if (filters?.programId)
    items = items.filter((a) => a.programId === filters.programId);
  return items.sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
}

export async function getApplicationById(
  id: string
): Promise<ApplicationDocument | null> {
  const db = getAdminDb();
  const snap = await db.collection(COLLECTIONS.admissions).doc(id).get();
  if (!snap.exists) return null;
  return mapApplication(snap.id, snap.data() ?? {});
}

export async function listApplicationStatusHistory(
  applicationId: string
): Promise<AdmissionStatusHistoryDocument[]> {
  const db = getAdminDb();
  const snap = await db
    .collection(COLLECTIONS.admissionStatusHistory)
    .where("applicationId", "==", applicationId)
    .limit(100)
    .get();
  return snap.docs
    .map((doc) => {
      const d = doc.data();
      return {
        id: doc.id,
        applicationId: String(d.applicationId ?? applicationId),
        fromStatus: (d.fromStatus as ApplicationStatus) ?? null,
        toStatus: (d.toStatus as ApplicationStatus) ?? "submitted",
        reason: String(d.reason ?? ""),
        actorUid: String(d.actorUid ?? ""),
        createdAt: toIsoString(d.createdAt) ?? "",
      };
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function transitionApplicationStatus(params: {
  applicationId: string;
  toStatus: ApplicationStatus;
  reason: string;
  assignedReviewerUid?: string | null;
  internalNotes?: string;
  decisionSummary?: string;
  actorUid: string;
  actorRole: UserRole;
}): Promise<ApplicationDocument> {
  const db = getAdminDb();
  const ref = db.collection(COLLECTIONS.admissions).doc(params.applicationId);
  const existing = await getApplicationById(params.applicationId);
  if (!existing) throw new Error("Application not found");

  if (!isValidApplicationTransition(existing.status, params.toStatus)) {
    throw new Error(
      `Invalid application status transition from "${existing.status}" to "${params.toStatus}"`
    );
  }

  const now = nowTimestamp();
  const isFinalDecision =
    params.toStatus === "accepted" ||
    params.toStatus === "rejected" ||
    params.toStatus === "waitlisted";

  const patch: Record<string, unknown> = {
    status: params.toStatus,
    updatedAt: now,
  };
  if (params.assignedReviewerUid !== undefined) {
    patch.assignedReviewerUid = params.assignedReviewerUid;
  }
  if (params.internalNotes !== undefined) {
    patch.internalNotes = params.internalNotes;
  }
  if (params.decisionSummary !== undefined) {
    patch.decisionSummary = params.decisionSummary;
  }
  if (isFinalDecision) {
    patch.decidedByUid = params.actorUid;
    patch.decidedAt = now;
  }

  await ref.update(patch);

  await db.collection(COLLECTIONS.admissionStatusHistory).add({
    applicationId: params.applicationId,
    fromStatus: existing.status,
    toStatus: params.toStatus,
    reason: params.reason,
    actorUid: params.actorUid,
    createdAt: now,
  });

  await writeAuditLog({
    action: isFinalDecision ? "admission.decided" : "admission.status_changed",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.admissions,
    targetId: params.applicationId,
    summary: `Application ${existing.trackingCode}: ${existing.status} -> ${params.toStatus}`,
    metadata: {
      fromStatus: existing.status,
      toStatus: params.toStatus,
      reason: params.reason,
    },
  });

  return (await getApplicationById(params.applicationId))!;
}

function mapAdmissionDocument(
  id: string,
  d: Record<string, unknown>,
  fallbackAppId = ""
): AdmissionDocumentRecord {
  return {
    id,
    applicationId: String(d.applicationId ?? fallbackAppId),
    studentId: typeof d.studentId === "string" ? d.studentId : null,
    documentType:
      (d.documentType as AdmissionDocumentType) ?? "additional_requested",
    fileName: String(d.fileName ?? ""),
    safeFileName: String(d.safeFileName ?? ""),
    mimeType: String(d.mimeType ?? ""),
    fileSizeBytes: Number(d.fileSizeBytes ?? 0),
    verifiedSizeBytes:
      typeof d.verifiedSizeBytes === "number" ? d.verifiedSizeBytes : null,
    storageKey: String(d.storageKey ?? ""),
    uploadStatus:
      (d.uploadStatus as AdmissionDocumentRecord["uploadStatus"]) ?? "uploaded",
    uploadExpiresAt:
      typeof d.uploadExpiresAt === "string" ? d.uploadExpiresAt : null,
    etag: typeof d.etag === "string" ? d.etag : null,
    version: typeof d.version === "number" ? d.version : 1,
    replacesDocumentId:
      typeof d.replacesDocumentId === "string" ? d.replacesDocumentId : null,
    replacedByDocumentId:
      typeof d.replacedByDocumentId === "string"
        ? d.replacedByDocumentId
        : null,
    status: (d.status as AdmissionDocumentStatus) ?? "pending_review",
    reviewNotes: String(d.reviewNotes ?? ""),
    reviewedByUid: typeof d.reviewedByUid === "string" ? d.reviewedByUid : null,
    reviewedAt: toIsoString(d.reviewedAt),
    reviewHistory: Array.isArray(d.reviewHistory)
      ? (d.reviewHistory as AdmissionDocumentRecord["reviewHistory"])
      : [],
    uploadedByUid: String(d.uploadedByUid ?? ""),
    createdAt: toIsoString(d.createdAt) ?? "",
    updatedAt: toIsoString(d.updatedAt) ?? "",
  };
}

export async function getAdmissionDocumentById(
  documentId: string
): Promise<AdmissionDocumentRecord | null> {
  const db = getAdminDb();
  const snap = await db
    .collection(COLLECTIONS.admissionDocuments)
    .doc(documentId)
    .get();
  if (!snap.exists) return null;
  return mapAdmissionDocument(snap.id, snap.data() ?? {});
}

export async function listAdmissionDocuments(
  applicationId: string
): Promise<AdmissionDocumentRecord[]> {
  const db = getAdminDb();
  const snap = await db
    .collection(COLLECTIONS.admissionDocuments)
    .where("applicationId", "==", applicationId)
    .limit(50)
    .get();
  return snap.docs
    .map((doc) => mapAdmissionDocument(doc.id, doc.data(), applicationId))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function listStudentAdmissionDocuments(
  studentId: string,
  applicationId?: string | null
): Promise<AdmissionDocumentRecord[]> {
  const db = getAdminDb();
  const byStudentSnap = await db
    .collection(COLLECTIONS.admissionDocuments)
    .where("studentId", "==", studentId)
    .limit(50)
    .get();

  const map = new Map<string, AdmissionDocumentRecord>();
  for (const doc of byStudentSnap.docs) {
    map.set(doc.id, mapAdmissionDocument(doc.id, doc.data()));
  }

  if (applicationId) {
    const byApp = await listAdmissionDocuments(applicationId);
    for (const item of byApp) {
      if (!map.has(item.id)) map.set(item.id, item);
    }
  }

  return Array.from(map.values()).sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt)
  );
}

/**
 * Step 1 of secure Backblaze B2 upload:
 * - Validates MIME type, file extension, path safety, and file size limits.
 * - Creates a pending_upload metadata record in Firestore with a unique, non-overwritable storage key.
 * - Issues a short-lived server-signed B2 PUT URL (never exposes B2 credentials).
 */
export async function initiateAdmissionDocumentUpload(params: {
  applicationId: string;
  studentId?: string | null;
  documentType: AdmissionDocumentType;
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
  replacesDocumentId?: string | null;
  actorUid: string;
  actorRole: UserRole;
}): Promise<{
  document: Omit<AdmissionDocumentRecord, "storageKey">;
  upload: ReturnType<typeof createSignedB2UploadUrl>;
}> {
  const check = validateDocumentUploadPolicy({
    fileName: params.fileName,
    mimeType: params.mimeType,
    fileSizeBytes: params.fileSizeBytes,
  });
  if (!check.valid) throw new Error(check.error);

  const db = getAdminDb();
  let nextVersion = 1;
  if (params.replacesDocumentId) {
    const prev = await getAdmissionDocumentById(params.replacesDocumentId);
    if (!prev) throw new Error("Previous document to replace was not found");
    if (prev.applicationId !== params.applicationId) {
      throw new Error("Replacement document must belong to the same application");
    }
    nextVersion = prev.version + 1;
  }

  const ref = db.collection(COLLECTIONS.admissionDocuments).doc();
  const storageKey = buildAdmissionDocumentStorageKey({
    applicationId: params.applicationId,
    documentId: ref.id,
    safeFileName: check.safeFileName,
  });

  const upload = createSignedB2UploadUrl({
    storageKey,
    contentType: params.mimeType.trim().toLowerCase(),
    expiresInSeconds: 300,
  });

  const now = nowTimestamp();
  const uploadStatus = upload.configured ? "pending_upload" : "upload_failed";

  await ref.set({
    applicationId: params.applicationId,
    studentId: params.studentId ?? null,
    documentType: params.documentType,
    fileName: params.fileName,
    safeFileName: check.safeFileName,
    mimeType: params.mimeType.trim().toLowerCase(),
    fileSizeBytes: params.fileSizeBytes,
    verifiedSizeBytes: null,
    storageKey,
    uploadStatus,
    uploadExpiresAt: upload.expiresAt,
    etag: null,
    version: nextVersion,
    replacesDocumentId: params.replacesDocumentId ?? null,
    replacedByDocumentId: null,
    status: "pending_review",
    reviewNotes: "",
    reviewedByUid: null,
    reviewedAt: null,
    reviewHistory: [],
    uploadedByUid: params.actorUid,
    createdAt: now,
    updatedAt: now,
  });

  const saved = (await getAdmissionDocumentById(ref.id))!;
  const { storageKey: _stripped, ...safeDoc } = saved;
  void _stripped;

  return { document: safeDoc, upload };
}

/**
 * Step 2 of secure Backblaze B2 upload:
 * - Verifies actual object existence and metadata in Backblaze B2 via signed HEAD request.
 * - Never marks uploadStatus="uploaded" unless B2 confirms the object exists and satisfies policy.
 * - Marks replaced document cleanly while preserving its review history.
 */
export async function completeAdmissionDocumentUpload(params: {
  documentId: string;
  actorUid: string;
  actorRole: UserRole;
  fetchImpl?: typeof fetch;
}): Promise<Omit<AdmissionDocumentRecord, "storageKey">> {
  const existing = await getAdmissionDocumentById(params.documentId);
  if (!existing) throw new Error("Admission document record not found");

  if (existing.uploadStatus === "uploaded") {
    const { storageKey: _k, ...safeDoc } = existing;
    void _k;
    return safeDoc;
  }

  const verification = await verifyB2ObjectExists({
    storageKey: existing.storageKey,
    fetchImpl: params.fetchImpl,
  });

  const db = getAdminDb();
  const ref = db.collection(COLLECTIONS.admissionDocuments).doc(existing.id);
  const now = nowTimestamp();

  if (!verification.configured || !verification.exists) {
    await ref.update({
      uploadStatus: "upload_failed",
      updatedAt: now,
    });
    throw new Error(
      verification.error || "Uploaded file could not be verified in private storage"
    );
  }

  const metaCheck = validateB2VerifiedMetadata({
    declaredMimeType: existing.mimeType,
    declaredSizeBytes: existing.fileSizeBytes,
    actualContentLength: verification.contentLength,
    actualContentType: verification.contentType,
  });

  if (!metaCheck.valid) {
    await ref.update({
      uploadStatus: "upload_failed",
      updatedAt: now,
    });
    throw new Error(metaCheck.error || "Uploaded file metadata violated storage policy");
  }

  await db.runTransaction(async (tx) => {
    tx.update(ref, {
      uploadStatus: "uploaded",
      verifiedSizeBytes: verification.contentLength,
      etag: verification.etag,
      updatedAt: now,
    });

    if (existing.replacesDocumentId) {
      const prevRef = db
        .collection(COLLECTIONS.admissionDocuments)
        .doc(existing.replacesDocumentId);
      tx.update(prevRef, {
        uploadStatus: "replaced",
        replacedByDocumentId: existing.id,
        updatedAt: now,
      });
    }
  });

  await writeAuditLog({
    action: "admission.document_reviewed",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.admissionDocuments,
    targetId: existing.id,
    summary: `Verified private B2 upload for ${existing.documentType} (${existing.safeFileName}, v${existing.version})`,
    metadata: {
      applicationId: existing.applicationId,
      verifiedSizeBytes: verification.contentLength,
      replacesDocumentId: existing.replacesDocumentId,
    },
  });

  const updated = (await getAdmissionDocumentById(existing.id))!;
  const { storageKey: _k, ...safeDoc } = updated;
  void _k;
  return safeDoc;
}

export async function abortAdmissionDocumentUpload(params: {
  documentId: string;
  reason: string;
  actorUid: string;
}): Promise<{ id: string; uploadStatus: "abandoned" }> {
  const existing = await getAdmissionDocumentById(params.documentId);
  if (!existing) throw new Error("Document record not found");
  if (existing.uploadStatus === "uploaded") {
    throw new Error("Cannot abort an already verified upload");
  }

  const db = getAdminDb();
  await db.collection(COLLECTIONS.admissionDocuments).doc(existing.id).update({
    uploadStatus: "abandoned",
    reviewNotes: params.reason,
    updatedAt: nowTimestamp(),
  });
  return { id: existing.id, uploadStatus: "abandoned" };
}

export async function registerAdmissionDocument(params: {
  applicationId: string;
  documentType: AdmissionDocumentType;
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
  actorUid: string;
}): Promise<AdmissionDocumentRecord> {
  const check = validateDocumentUploadPolicy({
    fileName: params.fileName,
    mimeType: params.mimeType,
    fileSizeBytes: params.fileSizeBytes,
  });
  if (!check.valid) throw new Error(check.error);

  const db = getAdminDb();
  const ref = db.collection(COLLECTIONS.admissionDocuments).doc();
  const storageKey = buildAdmissionDocumentStorageKey({
    applicationId: params.applicationId,
    documentId: ref.id,
    safeFileName: check.safeFileName,
  });
  const now = nowTimestamp();

  await ref.set({
    applicationId: params.applicationId,
    studentId: null,
    documentType: params.documentType,
    fileName: params.fileName,
    safeFileName: check.safeFileName,
    mimeType: params.mimeType,
    fileSizeBytes: params.fileSizeBytes,
    verifiedSizeBytes: null,
    storageKey,
    uploadStatus: "pending_upload",
    uploadExpiresAt: null,
    etag: null,
    version: 1,
    replacesDocumentId: null,
    replacedByDocumentId: null,
    status: "pending_review",
    reviewNotes: "",
    reviewedByUid: null,
    reviewedAt: null,
    reviewHistory: [],
    uploadedByUid: params.actorUid,
    createdAt: now,
    updatedAt: now,
  });

  return (await getAdmissionDocumentById(ref.id))!;
}

export async function reviewAdmissionDocument(params: {
  documentId: string;
  status: "approved" | "rejected" | "reupload_requested";
  reviewNotes: string;
  actorUid: string;
  actorRole: UserRole;
}): Promise<{ id: string; status: string }> {
  const existing = await getAdmissionDocumentById(params.documentId);
  if (!existing) throw new Error("Admission document not found");

  const db = getAdminDb();
  const ref = db.collection(COLLECTIONS.admissionDocuments).doc(params.documentId);
  const now = nowTimestamp();
  const nowIso = new Date().toISOString();

  const nextHistory = [
    ...existing.reviewHistory,
    {
      status: params.status,
      reviewNotes: params.reviewNotes,
      reviewedByUid: params.actorUid,
      reviewedAt: nowIso,
    },
  ];

  await ref.update({
    status: params.status,
    reviewNotes: params.reviewNotes,
    reviewedByUid: params.actorUid,
    reviewedAt: now,
    reviewHistory: nextHistory,
    updatedAt: now,
  });

  await writeAuditLog({
    action: "admission.document_reviewed",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.admissionDocuments,
    targetId: params.documentId,
    summary: `Reviewed admission document (${params.status})`,
    metadata: { status: params.status, reviewCount: nextHistory.length },
  });

  return { id: params.documentId, status: params.status };
}

export async function getSignedAdmissionDocumentUrl(documentId: string) {
  const existing = await getAdmissionDocumentById(documentId);
  if (!existing) throw new Error("Document not found");
  if (
    existing.uploadStatus !== "uploaded" &&
    existing.uploadStatus !== "replaced"
  ) {
    throw new Error(
      `Document binary is not available for download (status: ${existing.uploadStatus})`
    );
  }
  return createSignedB2DownloadUrl({
    storageKey: existing.storageKey,
    expiresInSeconds: 300,
  });
}

export async function listApplicationInterviews(
  applicationId: string
): Promise<AdmissionInterviewDocument[]> {
  const db = getAdminDb();
  const snap = await db
    .collection(COLLECTIONS.admissionInterviews)
    .where("applicationId", "==", applicationId)
    .limit(30)
    .get();
  return snap.docs.map((doc) => {
    const d = doc.data();
    return {
      id: doc.id,
      applicationId: String(d.applicationId ?? applicationId),
      appointmentType:
        d.appointmentType === "audition" ? "audition" : "interview",
      scheduledAtUtc: String(d.scheduledAtUtc ?? ""),
      timeZone: String(d.timeZone ?? "America/New_York"),
      modality: (d.modality as Modality) ?? "in_person",
      locationOrMeetingUrl: String(d.locationOrMeetingUrl ?? ""),
      assignedEvaluatorUid: String(d.assignedEvaluatorUid ?? ""),
      status:
        (d.status as AdmissionInterviewDocument["status"]) ?? "scheduled",
      evaluationNotes: String(d.evaluationNotes ?? ""),
      auditionCriteriaScores:
        (d.auditionCriteriaScores as Record<string, string>) ?? {},
      overallRecommendation:
        (d.overallRecommendation as AdmissionInterviewDocument["overallRecommendation"]) ??
        null,
      createdByUid: String(d.createdByUid ?? ""),
      createdAt: toIsoString(d.createdAt) ?? "",
      updatedAt: toIsoString(d.updatedAt) ?? "",
    };
  });
}

export async function scheduleApplicationInterview(params: {
  applicationId: string;
  appointmentType: "interview" | "audition";
  scheduledAtUtc: string;
  timeZone: string;
  modality: Modality;
  locationOrMeetingUrl: string;
  assignedEvaluatorUid: string;
  evaluationNotes: string;
  actorUid: string;
  actorRole: UserRole;
}): Promise<AdmissionInterviewDocument> {
  const db = getAdminDb();
  const ref = db.collection(COLLECTIONS.admissionInterviews).doc();
  const now = nowTimestamp();

  await ref.set({
    applicationId: params.applicationId,
    appointmentType: params.appointmentType,
    scheduledAtUtc: params.scheduledAtUtc,
    timeZone: params.timeZone,
    modality: params.modality,
    locationOrMeetingUrl: params.locationOrMeetingUrl,
    assignedEvaluatorUid: params.assignedEvaluatorUid,
    status: "scheduled",
    evaluationNotes: params.evaluationNotes,
    auditionCriteriaScores: {},
    overallRecommendation: null,
    createdByUid: params.actorUid,
    createdAt: now,
    updatedAt: now,
  });

  await writeAuditLog({
    action: "admission.interview_scheduled",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.admissionInterviews,
    targetId: ref.id,
    summary: `Scheduled ${params.appointmentType} for application ${params.applicationId}`,
    metadata: {
      applicationId: params.applicationId,
      scheduledAtUtc: params.scheduledAtUtc,
    },
  });

  const list = await listApplicationInterviews(params.applicationId);
  return list.find((i) => i.id === ref.id)!;
}

/**
 * Formal Acceptance -> Student + Billing Account + Enrollment + Onboarding workflow.
 * - Transactional duplicate prevention for student & enrollment.
 * - Preserves agreedPricingSnapshot when a tuition plan is assigned.
 * - Never automatically charges tuition or activates student while mandatory onboarding is incomplete.
 */
export async function convertAcceptedApplicationToEnrollment(params: {
  applicationId: string;
  programId: string;
  academicLevelId: AcademicLevelId;
  academicPeriodId: string;
  modality: Modality;
  tuitionPlanId: string | null;
  responsiblePayerType: "student" | "parent_guardian" | "sponsor";
  responsiblePayerUid: string | null;
  initialEnrollmentStatus: "pending" | "awaiting_payment";
  actorUid: string;
  actorRole: UserRole;
}): Promise<{
  studentId: string;
  enrollmentId: string;
  onboardingId: string;
}> {
  const app = await getApplicationById(params.applicationId);
  if (!app) throw new Error("Application not found");
  if (app.status !== "accepted") {
    throw new Error("Only accepted applications can be converted to enrollments");
  }
  if (app.convertedStudentId && app.convertedEnrollmentId) {
    throw new Error("This application has already been converted to an enrollment");
  }

  const [settings, tuitionPlan] = await Promise.all([
    getAdmissionsSettings(),
    params.tuitionPlanId ? getTuitionPlanById(params.tuitionPlanId) : Promise.resolve(null),
  ]);

  const db = getAdminDb();
  const appRef = db.collection(COLLECTIONS.admissions).doc(params.applicationId);

  // Check for existing student by email to prevent duplicate student creation
  const existingStuSnap = await db
    .collection(COLLECTIONS.students)
    .where("email", "==", app.email.toLowerCase())
    .limit(1)
    .get();

  const studentRef = existingStuSnap.empty
    ? db.collection(COLLECTIONS.students).doc()
    : existingStuSnap.docs[0].ref;
  const studentId = studentRef.id;

  const enrollmentId = `enr_${studentId}_${params.programId}_${params.academicPeriodId}`.replace(
    /[^a-zA-Z0-9_-]/g,
    "_"
  );
  const enrollmentRef = db.collection(COLLECTIONS.enrollments).doc(enrollmentId);
  const billingRef = db.collection(COLLECTIONS.billingAccounts).doc(studentId);
  const onboardingRef = db.collection(COLLECTIONS.studentOnboarding).doc(studentId);
  const now = nowTimestamp();
  const todayIso = new Date().toISOString().slice(0, 10);

  const [firstName, ...rest] = app.fullLegalName.trim().split(/\s+/);
  const lastName = rest.join(" ") || firstName;
  const payerUid = params.responsiblePayerUid || studentId;

  const mandatorySet = new Set(settings.mandatoryOnboardingTasks);
  const initialTasks: OnboardingTaskState[] = ONBOARDING_TASK_KEYS.map((key) => {
    const preCompleted =
      key === "application_accepted" ||
      key === "billing_account_created" ||
      key === "program_assigned" ||
      key === "academic_period_assigned" ||
      (key === "tuition_plan_assigned" && Boolean(tuitionPlan));
    return {
      key,
      label: TASK_LABELS[key],
      mandatory: mandatorySet.has(key),
      completed: preCompleted,
      completedAt: preCompleted ? new Date().toISOString() : null,
      completedByUid: preCompleted ? params.actorUid : null,
      notes: "",
    };
  });
  const prog = computeOnboardingProgress(initialTasks);

  await db.runTransaction(async (tx) => {
    const freshApp = await tx.get(appRef);
    if (freshApp.data()?.convertedEnrollmentId) {
      throw new Error("Application already converted");
    }
    const existingEnr = await tx.get(enrollmentRef);
    if (existingEnr.exists) {
      throw new Error("Duplicate enrollment detected for this student, program, and period");
    }

    if (existingStuSnap.empty) {
      tx.set(studentRef, {
        userId: studentId,
        studentCode: `RMA-STU-${new Date().getFullYear()}-${studentId
          .slice(0, 6)
          .toUpperCase()}`,
        firstName,
        lastName,
        fullName: app.fullLegalName,
        email: app.email.toLowerCase(),
        phone: app.phone,
        photoURL: null,
        address: app.residentialAddress,
        preferredLanguage: app.preferredLanguage,
        dateOfBirth: app.dateOfBirth,
        enrollmentStatus: params.initialEnrollmentStatus,
        lifecycleStatus: "enrolled",
        accountStatus: "pending",
        academicProgramIds: [params.programId],
        currentAcademicLevel: params.academicLevelId,
        modality: params.modality,
        parentIds: [],
        assignedTeacherIds: [],
        notes: `Admitted from application ${app.trackingCode}`,
        enrollmentDate: todayIso,
        createdAt: now,
        updatedAt: now,
      });
    }

    tx.set(enrollmentRef, {
      studentId,
      programId: params.programId,
      academicLevelId: params.academicLevelId,
      modality: params.modality,
      enrollmentDate: todayIso,
      academicPeriodId: params.academicPeriodId,
      enrollmentStatus: params.initialEnrollmentStatus,
      paymentStatus: "unpaid",
      notes: `Initiated from accepted application ${app.trackingCode}`,
      createdAt: now,
      updatedAt: now,
    });

    tx.set(
      billingRef,
      {
        studentId,
        responsiblePayerUid: payerUid,
        responsiblePayerType: params.responsiblePayerType,
        authorizedParentUids:
          params.responsiblePayerType === "parent_guardian" && payerUid !== studentId
            ? [payerUid]
            : [],
        activeTuitionPlanId: tuitionPlan?.id ?? null,
        agreedPricingSnapshot: tuitionPlan
          ? {
              planName: tuitionPlan.name,
              enrollmentFeeCents: tuitionPlan.enrollmentFeeCents,
              monthlyTuitionCents: tuitionPlan.monthlyTuitionCents,
              currency: tuitionPlan.currency,
              capturedAt: new Date().toISOString(),
            }
          : null,
        currency: tuitionPlan?.currency ?? "USD",
        totalInvoicedCents: 0,
        totalPaidCents: 0,
        totalRefundedCents: 0,
        outstandingBalanceCents: 0,
        creditBalanceCents: 0,
        nextDueDate: null,
        status: "active",
        updatedAt: now,
      },
      { merge: true }
    );

    tx.set(onboardingRef, {
      studentId,
      applicationId: params.applicationId,
      tasks: initialTasks,
      ...prog,
      updatedAt: now,
    });

    tx.update(appRef, {
      convertedStudentId: studentId,
      convertedEnrollmentId: enrollmentId,
      updatedAt: now,
    });
  });

  await db.collection(COLLECTIONS.studentLifecycleEvents).add({
    studentId,
    fromStatus: "admitted",
    toStatus: "enrolled",
    effectiveDate: todayIso,
    reason: `Formal enrollment initiated from application ${app.trackingCode}`,
    actorUid: params.actorUid,
    createdAt: now,
  });

  await writeAuditLog({
    action: "admission.converted_to_enrollment",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.admissions,
    targetId: params.applicationId,
    summary: `Converted accepted application ${app.trackingCode} into student ${studentId} & enrollment ${enrollmentId}`,
    metadata: { studentId, enrollmentId, tuitionPlanId: params.tuitionPlanId },
  });

  await createInAppNotification({
    idempotencyKey: `enr_init_${enrollmentId}`,
    recipientUid: studentId,
    category: "institutional",
    type: "institutional.enrollment_initiated",
    title: "Enrollment Initiated",
    message: `Your enrollment in ${params.programId} has been initiated. Complete your onboarding checklist to finalize activation.`,
    relatedEntityType: "enrollment",
    relatedEntityId: enrollmentId,
  }).catch(() => undefined);

  return { studentId, enrollmentId, onboardingId: studentId };
}

export async function transitionStudentLifecycle(params: {
  studentId: string;
  toStatus: StudentLifecycleStatus;
  effectiveDate: string;
  reason: string;
  actorUid: string;
  actorRole: UserRole;
}): Promise<StudentLifecycleEventDocument> {
  const db = getAdminDb();
  const stuRef = db.collection(COLLECTIONS.students).doc(params.studentId);
  const stuSnap = await stuRef.get();
  if (!stuSnap.exists) throw new Error("Student not found");

  const fromStatus =
    (stuSnap.data()?.lifecycleStatus as StudentLifecycleStatus) ?? "active";
  if (!isValidStudentLifecycleTransition(fromStatus, params.toStatus)) {
    throw new Error(
      `Invalid student lifecycle transition from "${fromStatus}" to "${params.toStatus}"`
    );
  }

  const now = nowTimestamp();
  await stuRef.update({
    lifecycleStatus: params.toStatus,
    updatedAt: now,
  });

  const evtRef = db.collection(COLLECTIONS.studentLifecycleEvents).doc();
  await evtRef.set({
    studentId: params.studentId,
    fromStatus,
    toStatus: params.toStatus,
    effectiveDate: params.effectiveDate,
    reason: params.reason,
    actorUid: params.actorUid,
    createdAt: now,
  });

  await writeAuditLog({
    action: "student.lifecycle_changed",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.students,
    targetId: params.studentId,
    summary: `Student lifecycle: ${fromStatus} -> ${params.toStatus}`,
    metadata: { fromStatus, toStatus: params.toStatus, reason: params.reason },
  });

  return {
    id: evtRef.id,
    studentId: params.studentId,
    fromStatus,
    toStatus: params.toStatus,
    effectiveDate: params.effectiveDate,
    reason: params.reason,
    actorUid: params.actorUid,
    createdAt: new Date().toISOString(),
  };
}

export async function getStudentOnboarding(
  studentId: string
): Promise<StudentOnboardingDocument | null> {
  const db = getAdminDb();
  const snap = await db
    .collection(COLLECTIONS.studentOnboarding)
    .doc(studentId)
    .get();
  if (!snap.exists) return null;
  const d = snap.data() ?? {};
  return {
    id: snap.id,
    studentId,
    applicationId: typeof d.applicationId === "string" ? d.applicationId : null,
    tasks: Array.isArray(d.tasks) ? (d.tasks as OnboardingTaskState[]) : [],
    completedMandatoryCount: Number(d.completedMandatoryCount ?? 0),
    totalMandatoryCount: Number(d.totalMandatoryCount ?? 0),
    completionPercentage: Number(d.completionPercentage ?? 0),
    isComplete: Boolean(d.isComplete),
    updatedAt: toIsoString(d.updatedAt) ?? "",
  };
}

export async function updateOnboardingTask(params: {
  studentId: string;
  taskKey: OnboardingTaskKey;
  completed: boolean;
  notes: string;
  actorUid: string;
  actorRole: UserRole;
}): Promise<StudentOnboardingDocument> {
  const existing = await getStudentOnboarding(params.studentId);
  if (!existing) throw new Error("Student onboarding checklist not found");

  const nowIso = new Date().toISOString();
  const updatedTasks = existing.tasks.map((t) =>
    t.key === params.taskKey
      ? {
          ...t,
          completed: params.completed,
          completedAt: params.completed ? nowIso : null,
          completedByUid: params.completed ? params.actorUid : null,
          notes: params.notes,
        }
      : t
  );
  const progress = computeOnboardingProgress(updatedTasks);

  const db = getAdminDb();
  await db
    .collection(COLLECTIONS.studentOnboarding)
    .doc(params.studentId)
    .update({
      tasks: updatedTasks,
      ...progress,
      updatedAt: nowTimestamp(),
    });

  await writeAuditLog({
    action: "onboarding.updated",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.studentOnboarding,
    targetId: params.studentId,
    summary: `Marked onboarding task "${params.taskKey}" as ${params.completed ? "completed" : "incomplete"}`,
    metadata: { taskKey: params.taskKey, completed: params.completed },
  });

  return (await getStudentOnboarding(params.studentId))!;
}

export async function verifyGuardianRelationship(params: {
  studentId: string;
  guardianUserId: string | null;
  fullName: string;
  email: string;
  phone: string;
  relationshipType: string;
  isPrimaryGuardian: boolean;
  isEmergencyContact: boolean;
  isResponsiblePayer: boolean;
  verificationStatus: "pending" | "verified" | "revoked";
  notes: string;
  actorUid: string;
  actorRole: UserRole;
}): Promise<GuardianRelationshipDocument> {
  const db = getAdminDb();
  const ref = db.collection(COLLECTIONS.guardianRelationships).doc();
  const now = nowTimestamp();

  await ref.set({
    studentId: params.studentId,
    guardianUserId: params.guardianUserId,
    fullName: params.fullName,
    email: params.email.toLowerCase(),
    phone: params.phone,
    relationshipType: params.relationshipType,
    isPrimaryGuardian: params.isPrimaryGuardian,
    isEmergencyContact: params.isEmergencyContact,
    isResponsiblePayer: params.isResponsiblePayer,
    verificationStatus: params.verificationStatus,
    verifiedByUid:
      params.verificationStatus === "verified" ? params.actorUid : null,
    verifiedAt: params.verificationStatus === "verified" ? now : null,
    notes: params.notes,
    createdAt: now,
    updatedAt: now,
  });

  await writeAuditLog({
    action: "guardian.verified",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.guardianRelationships,
    targetId: ref.id,
    summary: `Recorded guardian relationship (${params.verificationStatus}) for student ${params.studentId}`,
    metadata: {
      studentId: params.studentId,
      verificationStatus: params.verificationStatus,
      isResponsiblePayer: params.isResponsiblePayer,
    },
  });

  return {
    id: ref.id,
    ...params,
    verifiedByUid:
      params.verificationStatus === "verified" ? params.actorUid : null,
    verifiedAt:
      params.verificationStatus === "verified" ? new Date().toISOString() : null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

export async function listGuardianRelationships(
  studentId?: string
): Promise<GuardianRelationshipDocument[]> {
  const db = getAdminDb();
  const snap = await db
    .collection(COLLECTIONS.guardianRelationships)
    .limit(200)
    .get();
  let items: GuardianRelationshipDocument[] = snap.docs.map((doc) => {
    const d = doc.data();
    return {
      id: doc.id,
      studentId: String(d.studentId ?? ""),
      guardianUserId:
        typeof d.guardianUserId === "string" ? d.guardianUserId : null,
      fullName: String(d.fullName ?? ""),
      email: String(d.email ?? ""),
      phone: String(d.phone ?? ""),
      relationshipType: String(d.relationshipType ?? ""),
      isPrimaryGuardian: Boolean(d.isPrimaryGuardian),
      isEmergencyContact: Boolean(d.isEmergencyContact),
      isResponsiblePayer: Boolean(d.isResponsiblePayer),
      verificationStatus:
        (d.verificationStatus as GuardianRelationshipDocument["verificationStatus"]) ??
        "pending",
      verifiedByUid:
        typeof d.verifiedByUid === "string" ? d.verifiedByUid : null,
      verifiedAt: toIsoString(d.verifiedAt),
      notes: String(d.notes ?? ""),
      createdAt: toIsoString(d.createdAt) ?? "",
      updatedAt: toIsoString(d.updatedAt) ?? "",
    };
  });
  if (studentId) items = items.filter((g) => g.studentId === studentId);
  return items;
}

/**
 * Authoritative verified guardian check.
 * Requires an explicit guardianRelationships document with verificationStatus === "verified"
 * linked to guardianUserId. A matching email alone NEVER grants access.
 */
export async function isVerifiedGuardianForStudent(
  guardianUserId: string,
  studentId: string
): Promise<boolean> {
  if (!guardianUserId || !studentId) return false;
  const db = getAdminDb();
  const snap = await db
    .collection(COLLECTIONS.guardianRelationships)
    .where("studentId", "==", studentId)
    .where("guardianUserId", "==", guardianUserId)
    .limit(5)
    .get();

  return snap.docs.some((doc) => doc.data()?.verificationStatus === "verified");
}

export interface OnboardingDirectoryEntry {
  studentId: string;
  studentName: string;
  studentEmail: string;
  programId: string;
  academicPeriodId: string;
  enrollmentStatus: string;
  applicationId: string | null;
  completedMandatoryCount: number;
  totalMandatoryCount: number;
  completionPercentage: number;
  isComplete: boolean;
  updatedAt: string;
}

export async function listAllStudentOnboarding(filters?: {
  incompleteOnly?: boolean;
  programId?: string;
  academicPeriodId?: string;
}): Promise<OnboardingDirectoryEntry[]> {
  const db = getAdminDb();
  const [onboardingSnap, studentsSnap, enrollmentsSnap] = await Promise.all([
    db.collection(COLLECTIONS.studentOnboarding).limit(250).get(),
    db.collection(COLLECTIONS.students).limit(300).get(),
    db.collection(COLLECTIONS.enrollments).limit(400).get(),
  ]);

  const studentsMap = new Map<string, Record<string, unknown>>();
  for (const doc of studentsSnap.docs) {
    studentsMap.set(doc.id, doc.data());
  }

  const enrollmentsByStudent = new Map<string, Record<string, unknown>>();
  for (const doc of enrollmentsSnap.docs) {
    const d = doc.data();
    const sid = String(d.studentId ?? "");
    if (sid && !enrollmentsByStudent.has(sid)) {
      enrollmentsByStudent.set(sid, d);
    }
  }

  let rows: OnboardingDirectoryEntry[] = onboardingSnap.docs.map((doc) => {
    const d = doc.data();
    const studentId = String(d.studentId ?? doc.id);
    const stu = studentsMap.get(studentId) ?? {};
    const enr = enrollmentsByStudent.get(studentId) ?? {};
    const programId = String(
      enr.programId ??
        (Array.isArray(stu.academicProgramIds) ? stu.academicProgramIds[0] : "") ??
        ""
    );
    return {
      studentId,
      studentName: String(stu.fullName ?? studentId),
      studentEmail: String(stu.email ?? ""),
      programId,
      academicPeriodId: String(enr.academicPeriodId ?? ""),
      enrollmentStatus: String(
        enr.enrollmentStatus ?? stu.enrollmentStatus ?? "pending"
      ),
      applicationId:
        typeof d.applicationId === "string" ? d.applicationId : null,
      completedMandatoryCount: Number(d.completedMandatoryCount ?? 0),
      totalMandatoryCount: Number(d.totalMandatoryCount ?? 0),
      completionPercentage: Number(d.completionPercentage ?? 0),
      isComplete: Boolean(d.isComplete),
      updatedAt: toIsoString(d.updatedAt) ?? "",
    };
  });

  if (filters?.incompleteOnly) {
    rows = rows.filter((r) => !r.isComplete);
  }
  if (filters?.programId) {
    rows = rows.filter((r) => r.programId === filters.programId);
  }
  if (filters?.academicPeriodId) {
    rows = rows.filter((r) => r.academicPeriodId === filters.academicPeriodId);
  }

  return rows.sort((a, b) => a.completionPercentage - b.completionPercentage);
}
