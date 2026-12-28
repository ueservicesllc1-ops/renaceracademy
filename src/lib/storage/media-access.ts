import type { UserDocument } from "@/lib/db/models";
import type { MediaAssetDocument } from "@/lib/db/campus-models";
import type { AdmissionDocumentRecord } from "@/lib/db/admissions-lifecycle-models";
import type { InvoiceDocument } from "@/lib/db/finance-models";
import { isAdminRole } from "@/lib/auth/roles";
import { canUserAccessResource } from "@/lib/storage/b2-storage";

/**
 * Authoritative access decision for Campus LMS mediaAssets (audio, video, PDF,
 * backing tracks, and student practical assignment submissions).
 */
export function canUserAccessCampusMediaAsset(params: {
  user: UserDocument | null;
  asset: Pick<
    MediaAssetDocument,
    "scope" | "programId" | "visibility" | "uploadedByUid" | "uploadStatus"
  >;
  enrolledProgramIds?: string[];
  assignedProgramIds?: string[];
}): { allowed: boolean; status: number; reason?: string } {
  const { user, asset, enrolledProgramIds = [], assignedProgramIds = [] } =
    params;

  if (!user) {
    return { allowed: false, status: 401, reason: "Authentication required" };
  }
  if (asset.uploadStatus !== "uploaded") {
    return {
      allowed: false,
      status: 404,
      reason: `Media asset is not available (status: ${asset.uploadStatus})`,
    };
  }

  const isUploader = asset.uploadedByUid === user.uid;
  const isAdmin = isAdminRole(user.role);

  // Strict privacy for student practical submissions:
  // - Uploader student, admins, and teachers authorized for that program only
  // - Never readable by other students or unrelated parents
  if (asset.scope === "assignment_submission") {
    if (isUploader || isAdmin) return { allowed: true, status: 200 };
    if (
      user.role === "teacher" &&
      assignedProgramIds.includes(asset.programId)
    ) {
      return { allowed: true, status: 200 };
    }
    return {
      allowed: false,
      status: 403,
      reason: "You are not authorized to access this practical submission",
    };
  }

  if (
    isUploader ||
    canUserAccessResource({
      user,
      resource: { visibility: asset.visibility, programId: asset.programId },
      enrolledProgramIds,
      assignedProgramIds,
    })
  ) {
    return { allowed: true, status: 200 };
  }

  return {
    allowed: false,
    status: 403,
    reason: "You are not authorized to access this media asset",
  };
}

/**
 * Authoritative access decision for Admissions & Onboarding documents.
 * Prevents cross-student and unverified parent access.
 */
export function canUserAccessAdmissionDocument(params: {
  user: UserDocument | null;
  document: Pick<
    AdmissionDocumentRecord,
    "studentId" | "uploadedByUid" | "uploadStatus" | "applicationId"
  >;
  canManageAdmissionsDocs: boolean;
  callerStudentRecordId?: string | null;
  isVerifiedGuardian?: boolean;
}): { allowed: boolean; status: number; reason?: string } {
  const {
    user,
    document,
    canManageAdmissionsDocs,
    callerStudentRecordId = null,
    isVerifiedGuardian = false,
  } = params;

  if (!user) {
    return { allowed: false, status: 401, reason: "Authentication required" };
  }
  if (document.uploadStatus !== "uploaded") {
    return {
      allowed: false,
      status: 404,
      reason: "Document file has not been verified in storage",
    };
  }

  if (canManageAdmissionsDocs) {
    return { allowed: true, status: 200 };
  }

  if (user.role === "student") {
    const ownsByStudentId =
      Boolean(callerStudentRecordId) &&
      document.studentId === callerStudentRecordId;
    const ownsByUploader = document.uploadedByUid === user.uid;
    if (ownsByStudentId || ownsByUploader) {
      return { allowed: true, status: 200 };
    }
    return {
      allowed: false,
      status: 403,
      reason: "Students may only access their own admission documents",
    };
  }

  if (user.role === "parent") {
    if (isVerifiedGuardian) {
      return { allowed: true, status: 200 };
    }
    return {
      allowed: false,
      status: 403,
      reason: "An explicitly verified guardian relationship is required",
    };
  }

  return {
    allowed: false,
    status: 403,
    reason: "You do not have permission to access this admission document",
  };
}

/**
 * Authoritative access decision for Zelle payment proofs.
 * Enforces responsible-payer restriction for parents so non-payer guardians
 * cannot upload or download private financial proof documents.
 */
export function canUserAccessZelleProof(params: {
  user: UserDocument | null;
  invoice: Pick<InvoiceDocument, "studentId" | "responsiblePayerUid">;
  canAccessFinanceAdmin: boolean;
  isVerifiedResponsiblePayer?: boolean;
}): { allowed: boolean; status: number; reason?: string } {
  const {
    user,
    invoice,
    canAccessFinanceAdmin,
    isVerifiedResponsiblePayer = false,
  } = params;

  if (!user) {
    return { allowed: false, status: 401, reason: "Authentication required" };
  }
  if (canAccessFinanceAdmin) {
    return { allowed: true, status: 200 };
  }
  if (user.role === "student") {
    if (invoice.studentId === user.uid) {
      return { allowed: true, status: 200 };
    }
    return {
      allowed: false,
      status: 403,
      reason: "Students may only access financial proofs for their own invoices",
    };
  }
  if (user.role === "parent") {
    if (
      invoice.responsiblePayerUid === user.uid ||
      isVerifiedResponsiblePayer
    ) {
      return { allowed: true, status: 200 };
    }
    return {
      allowed: false,
      status: 403,
      reason:
        "Responsible-payer authorization is required to access payment proofs",
    };
  }
  return {
    allowed: false,
    status: 403,
    reason: "You are not authorized to access payment proofs",
  };
}
