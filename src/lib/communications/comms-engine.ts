import { isAdminRole, type UserRole } from "@/lib/auth/roles";
import type {
  AnnouncementDocument,
  DeliveryChannel,
  NotificationCategory,
  NotificationPreferencesDocument,
} from "@/lib/db/communications-models";

export const DEFAULT_NOTIFICATION_PREFERENCES = (
  userId: string
): NotificationPreferencesDocument => ({
  id: userId,
  userId,
  categories: {
    academic: true,
    classes_attendance: true,
    lms: true,
    institutional: true,
    financial: true,
  },
  channels: {
    in_app: true,
    email: true,
    sms: false,
  },
  smsPhoneE164: null,
  smsConsentGranted: false,
  preferredLanguage: "es",
  updatedAt: "",
});

/**
 * Authoritative server-side audience targeting evaluator for institutional announcements.
 * - Draft, scheduled (future), archived, or expired announcements are hidden from non-admins.
 * - Students never see staff-only announcements; teachers never see admin-only announcements unless targeted.
 * - Parents only see announcements targeted to `parent` AND matching their linked children's programs/classes (when program/class filters are set).
 */
export function canUserViewAnnouncement(params: {
  userRole: UserRole;
  announcement: AnnouncementDocument;
  userProgramIds?: string[];
  userClassGroupIds?: string[];
  nowIso?: string;
}): boolean {
  const { userRole, announcement } = params;
  const now = params.nowIso ?? new Date().toISOString();

  if (isAdminRole(userRole)) return true;

  if (announcement.status !== "published") return false;
  if (announcement.expiresAt && announcement.expiresAt <= now) return false;
  if (announcement.scheduledFor && announcement.scheduledFor > now) return false;

  if (!announcement.targetRoles.includes(userRole)) {
    return false;
  }

  const programIds = params.userProgramIds ?? [];
  const classIds = params.userClassGroupIds ?? [];

  if (
    announcement.targetProgramIds.length > 0 &&
    !announcement.targetProgramIds.some((pid) => programIds.includes(pid))
  ) {
    return false;
  }

  if (
    announcement.targetClassGroupIds.length > 0 &&
    !announcement.targetClassGroupIds.some((cid) => classIds.includes(cid))
  ) {
    return false;
  }

  return true;
}

/**
 * Explicit role-based internal messaging access policy.
 * - No anonymous messaging or public chat rooms.
 * - Administrators may initiate conversations with authorized institutional users.
 * - Teachers may message assigned students, parents of assigned students, or administration.
 * - Students may ONLY message their assigned teachers or administration (never arbitrary students).
 * - Parents may ONLY message teachers of their linked children or administration (never other families).
 */
export function canInitiateConversation(params: {
  senderRole: UserRole;
  recipients: Array<{ uid: string; role: UserRole }>;
  assignedTeacherUids?: string[];
  assignedStudentUids?: string[];
  linkedParentUids?: string[];
}): { allowed: boolean; reason: string } {
  if (params.recipients.length === 0) {
    return { allowed: false, reason: "At least one recipient is required" };
  }

  if (isAdminRole(params.senderRole)) {
    return { allowed: true, reason: "Authorized administrative communication" };
  }

  const assignedTeachers = new Set(params.assignedTeacherUids ?? []);
  const assignedStudents = new Set(params.assignedStudentUids ?? []);
  const linkedParents = new Set(params.linkedParentUids ?? []);

  if (params.senderRole === "teacher") {
    const allAllowed = params.recipients.every(
      (r) =>
        isAdminRole(r.role) ||
        (r.role === "student" && assignedStudents.has(r.uid)) ||
        (r.role === "parent" && linkedParents.has(r.uid))
    );
    return allAllowed
      ? { allowed: true, reason: "Authorized faculty relationship" }
      : {
          allowed: false,
          reason:
            "Teachers may only message assigned students, their linked parents, or administration",
        };
  }

  if (params.senderRole === "student") {
    const allAllowed = params.recipients.every(
      (r) =>
        isAdminRole(r.role) ||
        (r.role === "teacher" && assignedTeachers.has(r.uid))
    );
    return allAllowed
      ? { allowed: true, reason: "Authorized student-faculty/admin inquiry" }
      : {
          allowed: false,
          reason:
            "Students may only message their assigned teachers or institutional administration",
        };
  }

  if (params.senderRole === "parent") {
    const allAllowed = params.recipients.every(
      (r) =>
        isAdminRole(r.role) ||
        (r.role === "teacher" && assignedTeachers.has(r.uid))
    );
    return allAllowed
      ? { allowed: true, reason: "Authorized parent-faculty/admin inquiry" }
      : {
          allowed: false,
          reason:
            "Parents may only message teachers of their linked children or administration",
        };
  }

  return { allowed: false, reason: "Unauthorized messaging role" };
}

/**
 * HTML-escapes variable values to prevent XSS / script injection in templates.
 */
export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Renders a communication template with strict variable allowlist validation and HTML escaping.
 */
export function renderSafeTemplate(params: {
  templateText: string;
  variables: Record<string, string>;
  allowedVariables: string[];
  escapeForHtml?: boolean;
}): { rendered: string; unknownVariables: string[] } {
  const allowedSet = new Set(params.allowedVariables);
  const unknownVariables: string[] = [];

  const rendered = params.templateText.replace(
    /\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g,
    (_match, key: string) => {
      if (!allowedSet.has(key)) {
        unknownVariables.push(key);
        return "";
      }
      const rawValue = params.variables[key] ?? "";
      return params.escapeForHtml ? escapeHtml(rawValue) : rawValue;
    }
  );

  return { rendered, unknownVariables };
}

/**
 * Evaluates whether a notification should be delivered on a channel given user preferences.
 * Mandatory security, account, or critical financial notices cannot be disabled on in-app/email.
 */
export function shouldDeliverChannel(params: {
  preferences: NotificationPreferencesDocument;
  category: NotificationCategory;
  channel: DeliveryChannel;
  isMandatory?: boolean;
}): boolean {
  const { preferences, category, channel, isMandatory = false } = params;

  if (channel === "sms") {
    // SMS always requires explicit opt-in consent and a phone number
    return (
      preferences.channels.sms &&
      preferences.smsConsentGranted &&
      Boolean(preferences.smsPhoneE164) &&
      (isMandatory || preferences.categories[category])
    );
  }

  if (isMandatory) {
    return true;
  }

  if (!preferences.channels[channel]) {
    return false;
  }

  return preferences.categories[category];
}
