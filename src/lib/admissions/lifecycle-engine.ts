import type {
  ApplicationDocument,
  ApplicationStatus,
  OnboardingTaskKey,
  OnboardingTaskState,
  StudentLifecycleStatus,
} from "@/lib/db/admissions-lifecycle-models";

/**
 * Determines whether an applicant is a minor (< 18 years old) on a given ISO date.
 */
export function isMinorApplicant(
  dateOfBirth: string,
  todayIso = new Date().toISOString().slice(0, 10)
): boolean {
  const [by, bm, bd] = dateOfBirth.split("-").map(Number);
  const [ty, tm, td] = todayIso.split("-").map(Number);
  if (!by || !bm || !bd || !ty || !tm || !td) return false;
  let age = ty - by;
  if (tm < bm || (tm === bm && td < bd)) {
    age -= 1;
  }
  return age < 18;
}

export function buildDuplicateApplicationKey(
  email: string,
  programId: string
): string {
  return `${email.trim().toLowerCase()}::${programId.trim().toLowerCase()}`;
}

const ALLOWED_APPLICATION_TRANSITIONS: Record<
  ApplicationStatus,
  readonly ApplicationStatus[]
> = {
  draft: ["submitted", "withdrawn", "archived"],
  submitted: [
    "under_review",
    "information_requested",
    "interview_scheduled",
    "rejected",
    "withdrawn",
    "archived",
  ],
  under_review: [
    "information_requested",
    "interview_scheduled",
    "accepted",
    "rejected",
    "waitlisted",
    "withdrawn",
  ],
  information_requested: [
    "under_review",
    "interview_scheduled",
    "rejected",
    "withdrawn",
  ],
  interview_scheduled: [
    "under_review",
    "accepted",
    "rejected",
    "waitlisted",
    "withdrawn",
  ],
  accepted: ["withdrawn", "archived"],
  rejected: ["under_review", "archived"],
  waitlisted: ["under_review", "accepted", "rejected", "withdrawn", "archived"],
  withdrawn: ["archived"],
  archived: [],
};

export function isValidApplicationTransition(
  from: ApplicationStatus,
  to: ApplicationStatus
): boolean {
  if (from === to) return true;
  return ALLOWED_APPLICATION_TRANSITIONS[from]?.includes(to) ?? false;
}

const ALLOWED_DOCUMENT_MIME_EXTENSIONS: Record<string, readonly string[]> = {
  "application/pdf": [".pdf"],
  "image/jpeg": [".jpg", ".jpeg"],
  "image/png": [".png"],
  "image/webp": [".webp"],
  "audio/mpeg": [".mp3"],
  "audio/wav": [".wav"],
  "audio/x-wav": [".wav"],
  "audio/mp4": [".m4a", ".mp4"],
  "audio/x-m4a": [".m4a"],
  "video/mp4": [".mp4"],
  "video/webm": [".webm"],
};

export function hasPathTraversalRisk(fileName: string): boolean {
  return (
    fileName.includes("..") ||
    fileName.includes("/") ||
    fileName.includes("\\") ||
    fileName.includes("\0")
  );
}

export function sanitizeDocumentFileName(fileName: string): string {
  const base = fileName
    .trim()
    .replace(/\.\./g, "")
    .replace(/[/\\\0]+/g, "");
  return (
    base
      .toLowerCase()
      .replace(/[^a-z0-9._-]+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^\.+/, "")
      .slice(0, 120) || "document"
  );
}

/**
 * Validates allowed MIME types, file extension consistency, path traversal safety,
 * and file size limits (10MB docs/images, 25MB audio/video).
 */
export function validateDocumentUploadPolicy(params: {
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
}): { valid: boolean; safeFileName: string; maxBytes: number; error?: string } {
  const normalizedMime = params.mimeType.trim().toLowerCase();
  const isMedia =
    normalizedMime.startsWith("audio/") || normalizedMime.startsWith("video/");
  const maxBytes = isMedia ? 25 * 1024 * 1024 : 10 * 1024 * 1024;

  if (hasPathTraversalRisk(params.fileName)) {
    return {
      valid: false,
      safeFileName: sanitizeDocumentFileName(params.fileName),
      maxBytes,
      error: "Filename contains disallowed path characters",
    };
  }

  const safeFileName = sanitizeDocumentFileName(params.fileName);
  const allowedExts = ALLOWED_DOCUMENT_MIME_EXTENSIONS[normalizedMime];
  if (!allowedExts) {
    return {
      valid: false,
      safeFileName,
      maxBytes,
      error: `Unsupported file MIME type: ${params.mimeType}`,
    };
  }

  const matchesExt = allowedExts.some((ext) => safeFileName.endsWith(ext));
  if (!matchesExt) {
    return {
      valid: false,
      safeFileName,
      maxBytes,
      error: `File extension does not match MIME type ${normalizedMime} (allowed: ${allowedExts.join(", ")})`,
    };
  }

  if (params.fileSizeBytes <= 0 || params.fileSizeBytes > maxBytes) {
    return {
      valid: false,
      safeFileName,
      maxBytes,
      error: `File size exceeds institutional limit (${isMedia ? "25MB" : "10MB"})`,
    };
  }
  return { valid: true, safeFileName, maxBytes };
}

/**
 * Validates B2 HEAD metadata against the originally authorized upload policy.
 */
export function validateB2VerifiedMetadata(params: {
  declaredMimeType: string;
  declaredSizeBytes: number;
  actualContentLength: number | null;
  actualContentType: string | null;
}): { valid: boolean; error?: string } {
  const normalizedDeclared = params.declaredMimeType.trim().toLowerCase();
  const isMedia =
    normalizedDeclared.startsWith("audio/") ||
    normalizedDeclared.startsWith("video/");
  const maxBytes = isMedia ? 25 * 1024 * 1024 : 10 * 1024 * 1024;

  if (
    params.actualContentLength === null ||
    params.actualContentLength <= 0 ||
    params.actualContentLength > maxBytes
  ) {
    return {
      valid: false,
      error: "Verified storage object size is empty or exceeds institutional policy",
    };
  }

  if (params.actualContentType) {
    const actualMime = params.actualContentType.split(";")[0].trim().toLowerCase();
    const isOctet = actualMime === "application/octet-stream" || actualMime === "b2/x-auto";
    if (!isOctet && actualMime !== normalizedDeclared) {
      return {
        valid: false,
        error: `Verified content type (${actualMime}) does not match authorized type (${normalizedDeclared})`,
      };
    }
  }

  return { valid: true };
}

export const STUDENT_SELF_COMPLETABLE_TASKS: readonly OnboardingTaskKey[] = [
  "student_profile_completed",
  "initial_orientation_completed",
];

export const GUARDIAN_ONBOARDING_TASKS: readonly OnboardingTaskKey[] = [
  "guardian_verified",
  "documents_approved",
  "tuition_plan_assigned",
  "billing_account_created",
  "enrollment_confirmed",
];

const ALLOWED_LIFECYCLE_TRANSITIONS: Record<
  StudentLifecycleStatus,
  readonly StudentLifecycleStatus[]
> = {
  applicant: ["admitted", "withdrawn"],
  admitted: ["enrolled", "withdrawn"],
  enrolled: ["active", "inactive", "suspended", "withdrawn"],
  active: ["inactive", "suspended", "withdrawn", "graduated"],
  inactive: ["active", "withdrawn"],
  suspended: ["active", "withdrawn"],
  withdrawn: ["applicant", "enrolled"],
  graduated: ["alumni"],
  alumni: ["enrolled"],
};

export function isValidStudentLifecycleTransition(
  from: StudentLifecycleStatus,
  to: StudentLifecycleStatus
): boolean {
  if (from === to) return true;
  return ALLOWED_LIFECYCLE_TRANSITIONS[from]?.includes(to) ?? false;
}

export const DEFAULT_MANDATORY_ONBOARDING_TASKS: OnboardingTaskKey[] = [
  "application_accepted",
  "student_account_created",
  "student_profile_completed",
  "tuition_plan_assigned",
  "billing_account_created",
  "enrollment_confirmed",
  "academic_period_assigned",
  "program_assigned",
];

export function computeOnboardingProgress(tasks: OnboardingTaskState[]): {
  completedMandatoryCount: number;
  totalMandatoryCount: number;
  completionPercentage: number;
  isComplete: boolean;
} {
  const mandatory = tasks.filter((t) => t.mandatory);
  const completedMandatoryCount = mandatory.filter((t) => t.completed).length;
  const totalMandatoryCount = mandatory.length;
  const completionPercentage =
    totalMandatoryCount > 0
      ? Math.round((completedMandatoryCount / totalMandatoryCount) * 100)
      : 0;

  return {
    completedMandatoryCount,
    totalMandatoryCount,
    completionPercentage,
    isComplete:
      totalMandatoryCount > 0 && completedMandatoryCount === totalMandatoryCount,
  };
}

export interface AdmissionsMetricsSummary {
  totalApplications: number;
  byStatus: Record<ApplicationStatus, number>;
  byProgram: Record<string, number>;
  byModality: Record<string, number>;
  acceptedCount: number;
  rejectedCount: number;
  waitlistedCount: number;
  /** Denominator: accepted + rejected decided applications (null if 0 decided) */
  acceptanceRatePercentage: number | null;
}

export function computeAdmissionsMetrics(
  applications: ApplicationDocument[]
): AdmissionsMetricsSummary {
  const byStatus: Record<ApplicationStatus, number> = {
    draft: 0,
    submitted: 0,
    under_review: 0,
    information_requested: 0,
    interview_scheduled: 0,
    accepted: 0,
    rejected: 0,
    waitlisted: 0,
    withdrawn: 0,
    archived: 0,
  };
  const byProgram: Record<string, number> = {};
  const byModality: Record<string, number> = {};

  for (const app of applications) {
    byStatus[app.status] = (byStatus[app.status] ?? 0) + 1;
    byProgram[app.programId] = (byProgram[app.programId] ?? 0) + 1;
    byModality[app.preferredModality] =
      (byModality[app.preferredModality] ?? 0) + 1;
  }

  const acceptedCount = byStatus.accepted;
  const rejectedCount = byStatus.rejected;
  const decidedDenominator = acceptedCount + rejectedCount;
  const acceptanceRatePercentage =
    decidedDenominator > 0
      ? Math.round((acceptedCount / decidedDenominator) * 100)
      : null;

  return {
    totalApplications: applications.length,
    byStatus,
    byProgram,
    byModality,
    acceptedCount,
    rejectedCount,
    waitlistedCount: byStatus.waitlisted,
    acceptanceRatePercentage,
  };
}
