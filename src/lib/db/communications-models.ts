import { z } from "zod";
import { OFFICIAL_ROLES, type UserRole } from "@/lib/auth/roles";

export const NOTIFICATION_CATEGORIES = [
  "academic",
  "classes_attendance",
  "lms",
  "financial",
  "institutional",
] as const;
export type NotificationCategory = (typeof NOTIFICATION_CATEGORIES)[number];

export const NOTIFICATION_PRIORITIES = [
  "low",
  "normal",
  "high",
  "urgent",
] as const;
export type NotificationPriority = (typeof NOTIFICATION_PRIORITIES)[number];

export const ANNOUNCEMENT_STATUSES = [
  "draft",
  "scheduled",
  "published",
  "archived",
  "expired",
] as const;
export type AnnouncementStatus = (typeof ANNOUNCEMENT_STATUSES)[number];

export const DELIVERY_CHANNELS = ["in_app", "email", "sms"] as const;
export type DeliveryChannel = (typeof DELIVERY_CHANNELS)[number];

export const DELIVERY_STATUSES = [
  "queued",
  "sent",
  "delivered",
  "failed",
  "skipped_preference",
  "provider_unconfigured",
] as const;
export type DeliveryStatus = (typeof DELIVERY_STATUSES)[number];

// -----------------------------------------------------------------------------
// Phase 10 Firestore Document Interfaces
// -----------------------------------------------------------------------------

export interface NotificationRecordDocument {
  id: string;
  idempotencyKey: string | null;
  recipientUid: string;
  category: NotificationCategory;
  priority: NotificationPriority;
  type: string;
  title: string;
  message: string;
  relatedEntityType: string;
  relatedEntityId: string;
  actionUrl: string | null;
  read: boolean;
  readAt: string | null;
  expiresAt: string | null;
  deliveryChannel: "in_app_firestore";
  createdAt: string;
}

export interface AnnouncementDocument {
  id: string;
  titleEs: string;
  titleEn: string;
  bodyEs: string;
  bodyEn: string;
  category: NotificationCategory;
  important: boolean;
  status: AnnouncementStatus;
  targetRoles: UserRole[];
  targetProgramIds: string[];
  targetAcademicPeriodIds: string[];
  targetClassGroupIds: string[];
  scheduledFor: string | null; // ISO timestamp
  publishedAt: string | null;
  expiresAt: string | null; // ISO timestamp
  createdByUid: string;
  publishedByUid: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ConversationDocument {
  id: string;
  subject: string;
  conversationType: "direct" | "authorized_group";
  participantUids: string[];
  relatedStudentId: string | null;
  relatedClassGroupId: string | null;
  lastMessagePreview: string;
  lastMessageAt: string | null;
  archivedByUids: string[];
  createdByUid: string;
  createdAt: string;
  updatedAt: string;
}

export interface MessageDocument {
  id: string;
  conversationId: string;
  participantUids: string[];
  senderUid: string;
  senderRole: UserRole;
  body: string;
  readByUids: string[];
  createdAt: string;
}

export interface NotificationPreferencesDocument {
  id: string; // Same as user UID
  userId: string;
  categories: {
    academic: boolean;
    classes_attendance: boolean;
    lms: boolean;
    institutional: boolean;
    financial: boolean; // Critical financial notices remain mandatory per policy
  };
  channels: {
    in_app: boolean;
    email: boolean;
    sms: boolean;
  };
  smsPhoneE164: string | null;
  smsConsentGranted: boolean;
  preferredLanguage: "es" | "en";
  updatedAt: string;
}

export interface NotificationTemplateDocument {
  id: string;
  code: string;
  name: string;
  category: NotificationCategory;
  subjectEs: string;
  subjectEn: string;
  bodyEs: string;
  bodyEn: string;
  allowedVariables: string[];
  status: "draft" | "active";
  updatedByUid: string;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationDeliveryEventDocument {
  id: string;
  idempotencyKey: string;
  notificationId: string | null;
  recipientUid: string;
  channel: DeliveryChannel;
  status: DeliveryStatus;
  providerName: string | null;
  providerMessageId: string | null;
  attemptCount: number;
  lastError: string | null;
  createdAt: string;
  updatedAt: string;
}

export const NOTIFICATION_JOB_STATUSES = [
  "queued",
  "processing",
  "delivered",
  "failed",
  "permanently_failed",
] as const;
export type NotificationJobStatus = (typeof NOTIFICATION_JOB_STATUSES)[number];

export interface NotificationJobDocument {
  id: string;
  idempotencyKey: string;
  recipientUid: string;
  recipientEmail: string | null;
  category: NotificationCategory;
  channel: DeliveryChannel;
  title: string;
  message: string;
  htmlBody: string | null;
  isMandatory: boolean;
  status: NotificationJobStatus;
  attempts: number;
  maxAttempts: number;
  nextRetryAt: string | null;
  claimedByWorkerId: string | null;
  leaseExpiresAt: string | null;
  providerName: string | null;
  providerMessageId: string | null;
  lastError: string | null;
  createdAt: string;
  updatedAt: string;
}

// -----------------------------------------------------------------------------
// Phase 10 Zod Validation Schemas
// -----------------------------------------------------------------------------

export const createAnnouncementSchema = z.object({
  titleEs: z.string().trim().min(3).max(160),
  titleEn: z.string().trim().min(3).max(160),
  bodyEs: z.string().trim().min(5).max(5000),
  bodyEn: z.string().trim().min(5).max(5000),
  category: z.enum(NOTIFICATION_CATEGORIES).default("institutional"),
  important: z.boolean().default(false),
  targetRoles: z.array(z.enum(OFFICIAL_ROLES)).min(1, "Select at least one target audience role"),
  targetProgramIds: z.array(z.string().trim().min(1)).default([]),
  targetAcademicPeriodIds: z.array(z.string().trim().min(1)).default([]),
  targetClassGroupIds: z.array(z.string().trim().min(1)).default([]),
  scheduledFor: z.string().trim().nullable().optional(),
  expiresAt: z.string().trim().nullable().optional(),
  status: z.enum(["draft", "scheduled", "published"]).default("draft"),
});

export const updateAnnouncementStatusSchema = z.object({
  announcementId: z.string().trim().min(1),
  status: z.enum(ANNOUNCEMENT_STATUSES),
  scheduledFor: z.string().trim().nullable().optional(),
  expiresAt: z.string().trim().nullable().optional(),
});

export const createConversationSchema = z.object({
  subject: z.string().trim().min(2).max(160),
  recipientUids: z.array(z.string().trim().min(1)).min(1).max(20),
  relatedStudentId: z.string().trim().nullable().optional(),
  relatedClassGroupId: z.string().trim().nullable().optional(),
  initialMessage: z.string().trim().min(1).max(4000),
});

export const sendMessageSchema = z.object({
  body: z.string().trim().min(1, "Message cannot be empty").max(4000),
});

export const updateNotificationPreferencesSchema = z.object({
  categories: z.object({
    academic: z.boolean(),
    classes_attendance: z.boolean(),
    lms: z.boolean(),
    institutional: z.boolean(),
    financial: z.boolean(),
  }),
  channels: z.object({
    in_app: z.boolean(),
    email: z.boolean(),
    sms: z.boolean(),
  }),
  smsPhoneE164: z.string().trim().max(24).nullable().optional(),
  smsConsentGranted: z.boolean().default(false),
  preferredLanguage: z.enum(["es", "en"]).default("es"),
});

export const saveNotificationTemplateSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2)
    .max(48)
    .regex(/^[A-Z0-9_]+$/, "Template code must be uppercase alphanumeric with underscores"),
  name: z.string().trim().min(3).max(120),
  category: z.enum(NOTIFICATION_CATEGORIES),
  subjectEs: z.string().trim().min(2).max(160),
  subjectEn: z.string().trim().min(2).max(160),
  bodyEs: z.string().trim().min(5).max(5000),
  bodyEn: z.string().trim().min(5).max(5000),
  allowedVariables: z.array(z.string().trim().regex(/^[a-zA-Z0-9_]+$/)).default([]),
  status: z.enum(["draft", "active"]).default("draft"),
});
