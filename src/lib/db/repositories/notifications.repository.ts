import { getAdminDb } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { nowTimestamp, toIsoString } from "@/lib/firebase/timestamps";
import type { NotificationDocument } from "@/lib/db/operations-models";
import type {
  NotificationCategory,
  NotificationDeliveryEventDocument,
  NotificationJobDocument,
  NotificationPreferencesDocument,
  NotificationPriority,
  NotificationRecordDocument,
} from "@/lib/db/communications-models";
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  shouldDeliverChannel,
} from "@/lib/communications/comms-engine";
import {
  sendEmailViaProvider,
  sendSmsViaProvider,
} from "@/lib/communications/providers";

export function inferCategoryFromNotificationType(
  type: string
): NotificationCategory {
  if (
    type.startsWith("invoice.") ||
    type.startsWith("payment.") ||
    type.startsWith("zelle.") ||
    type.startsWith("refund.") ||
    type.startsWith("scholarship.")
  ) {
    return "financial";
  }
  if (type.startsWith("course.")) return "lms";
  if (
    type.startsWith("class.") ||
    type.startsWith("schedule.") ||
    type.startsWith("session.") ||
    type.startsWith("teacher.")
  ) {
    return "classes_attendance";
  }
  if (
    type.startsWith("assessment.") ||
    type.startsWith("submission.") ||
    type.startsWith("grade.") ||
    type.startsWith("feedback.") ||
    type.startsWith("competency.") ||
    type.startsWith("progression.")
  ) {
    return "academic";
  }
  return "institutional";
}

function mapNotificationRecord(
  id: string,
  d: Record<string, unknown>
): NotificationRecordDocument {
  const type = String(d.type ?? "institutional.notice");
  return {
    id,
    idempotencyKey:
      typeof d.idempotencyKey === "string" ? d.idempotencyKey : null,
    recipientUid: String(d.recipientUid ?? ""),
    category:
      (d.category as NotificationCategory) ??
      inferCategoryFromNotificationType(type),
    priority: (d.priority as NotificationPriority) ?? "normal",
    type,
    title: String(d.title ?? ""),
    message: String(d.message ?? ""),
    relatedEntityType: String(d.relatedEntityType ?? ""),
    relatedEntityId: String(d.relatedEntityId ?? ""),
    actionUrl: typeof d.actionUrl === "string" ? d.actionUrl : null,
    read: Boolean(d.read),
    readAt: toIsoString(d.readAt),
    expiresAt: typeof d.expiresAt === "string" ? d.expiresAt : null,
    deliveryChannel: "in_app_firestore",
    createdAt: toIsoString(d.createdAt) ?? new Date().toISOString(),
  };
}

/**
 * Backwards-compatible in-app notification writer used by Phases 06–09.
 * Supports optional idempotencyKey to prevent duplicate notifications on retries.
 */
export async function createInAppNotification(params: {
  recipientUid: string;
  type: NotificationDocument["type"] | string;
  title: string;
  message: string;
  relatedEntityType: string;
  relatedEntityId: string;
  category?: NotificationCategory;
  priority?: NotificationPriority;
  actionUrl?: string | null;
  idempotencyKey?: string;
  expiresAt?: string | null;
}): Promise<string> {
  const db = getAdminDb();
  const category =
    params.category ?? inferCategoryFromNotificationType(params.type);

  if (params.idempotencyKey) {
    const docId = `notif_${params.idempotencyKey.replace(/[^a-zA-Z0-9_-]/g, "_")}`;
    const ref = db.collection(COLLECTIONS.notifications).doc(docId);
    const created = await db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (snap.exists) return false;
      tx.set(ref, {
        idempotencyKey: params.idempotencyKey,
        recipientUid: params.recipientUid,
        category,
        priority: params.priority ?? "normal",
        type: params.type,
        title: params.title,
        message: params.message,
        relatedEntityType: params.relatedEntityType,
        relatedEntityId: params.relatedEntityId,
        actionUrl: params.actionUrl ?? null,
        read: false,
        readAt: null,
        expiresAt: params.expiresAt ?? null,
        deliveryChannel: "in_app_firestore",
        createdAt: nowTimestamp(),
      });
      return true;
    });
    void created;
    return ref.id;
  }

  const ref = db.collection(COLLECTIONS.notifications).doc();
  await ref.set({
    idempotencyKey: null,
    recipientUid: params.recipientUid,
    category,
    priority: params.priority ?? "normal",
    type: params.type,
    title: params.title,
    message: params.message,
    relatedEntityType: params.relatedEntityType,
    relatedEntityId: params.relatedEntityId,
    actionUrl: params.actionUrl ?? null,
    read: false,
    readAt: null,
    expiresAt: params.expiresAt ?? null,
    deliveryChannel: "in_app_firestore",
    createdAt: nowTimestamp(),
  });
  return ref.id;
}

/**
 * Multi-channel notification dispatcher respecting user preferences, idempotency,
 * mandatory security/financial rules, and delivery event logging.
 */
export async function dispatchNotification(params: {
  idempotencyKey: string;
  recipientUid: string;
  recipientEmail?: string | null;
  category: NotificationCategory;
  priority?: NotificationPriority;
  type: string;
  title: string;
  message: string;
  htmlBody?: string;
  relatedEntityType: string;
  relatedEntityId: string;
  actionUrl?: string | null;
  isMandatory?: boolean;
}): Promise<{ notificationId: string | null; channelsAttempted: string[] }> {
  const db = getAdminDb();
  const prefs = await getNotificationPreferences(params.recipientUid);
  const channelsAttempted: string[] = [];
  let notificationId: string | null = null;

  // 1. In-app notification
  if (
    shouldDeliverChannel({
      preferences: prefs,
      category: params.category,
      channel: "in_app",
      isMandatory: params.isMandatory,
    })
  ) {
    channelsAttempted.push("in_app");
    notificationId = await createInAppNotification({
      idempotencyKey: params.idempotencyKey,
      recipientUid: params.recipientUid,
      category: params.category,
      priority: params.priority ?? "normal",
      type: params.type,
      title: params.title,
      message: params.message,
      relatedEntityType: params.relatedEntityType,
      relatedEntityId: params.relatedEntityId,
      actionUrl: params.actionUrl ?? null,
    });
  }

  // 2. Email delivery (only if recipient email exists & preferences allow)
  if (
    params.recipientEmail &&
    shouldDeliverChannel({
      preferences: prefs,
      category: params.category,
      channel: "email",
      isMandatory: params.isMandatory,
    })
  ) {
    channelsAttempted.push("email");
    const emailRes = await sendEmailViaProvider({
      to: params.recipientEmail,
      subject: params.title,
      htmlBody: params.htmlBody ?? `<p>${params.message}</p>`,
      textBody: params.message,
      idempotencyKey: `${params.idempotencyKey}_email`,
    });

    await db.collection(COLLECTIONS.notificationDeliveryEvents).add({
      idempotencyKey: `${params.idempotencyKey}_email`,
      notificationId,
      recipientUid: params.recipientUid,
      channel: "email",
      status: !emailRes.configured
        ? "provider_unconfigured"
        : emailRes.accepted
          ? "sent"
          : "failed",
      providerName: emailRes.providerName,
      providerMessageId: emailRes.providerMessageId,
      attemptCount: 1,
      lastError: emailRes.error ?? null,
      createdAt: nowTimestamp(),
      updatedAt: nowTimestamp(),
    });
  }

  // 3. Optional SMS delivery (strictly gated by consent + SMS_NOTIFICATIONS_ENABLED)
  if (
    prefs.smsPhoneE164 &&
    shouldDeliverChannel({
      preferences: prefs,
      category: params.category,
      channel: "sms",
      isMandatory: params.isMandatory,
    })
  ) {
    channelsAttempted.push("sms");
    const smsRes = await sendSmsViaProvider({
      toPhoneE164: prefs.smsPhoneE164,
      body: `${params.title}: ${params.message}`,
    });

    await db.collection(COLLECTIONS.notificationDeliveryEvents).add({
      idempotencyKey: `${params.idempotencyKey}_sms`,
      notificationId,
      recipientUid: params.recipientUid,
      channel: "sms",
      status: !smsRes.configured
        ? "provider_unconfigured"
        : smsRes.accepted
          ? "sent"
          : "failed",
      providerName: smsRes.providerName,
      providerMessageId: smsRes.providerMessageId,
      attemptCount: 1,
      lastError: smsRes.error ?? null,
      createdAt: nowTimestamp(),
      updatedAt: nowTimestamp(),
    });
  }

  return { notificationId, channelsAttempted };
}

export async function listUserNotifications(
  recipientUid: string,
  limit = 15
): Promise<NotificationDocument[]> {
  const { items } = await listUserNotificationsPaginated({
    recipientUid,
    limit,
  });
  return items.map((n) => ({
    id: n.id,
    recipientUid: n.recipientUid,
    type: n.type as NotificationDocument["type"],
    title: n.title,
    message: n.message,
    relatedEntityType: n.relatedEntityType,
    relatedEntityId: n.relatedEntityId,
    read: n.read,
    deliveryChannel: "in_app_firestore",
    createdAt: n.createdAt,
  }));
}

export async function listUserNotificationsPaginated(params: {
  recipientUid: string;
  category?: NotificationCategory;
  status?: "unread" | "read" | "all";
  limit?: number;
}): Promise<{
  items: NotificationRecordDocument[];
  unreadCount: number;
}> {
  const db = getAdminDb();
  const snap = await db
    .collection(COLLECTIONS.notifications)
    .where("recipientUid", "==", params.recipientUid)
    .limit(200)
    .get();

  const nowIso = new Date().toISOString();
  const all = snap.docs
    .map((doc) => mapNotificationRecord(doc.id, doc.data()))
    .filter((n) => !n.expiresAt || n.expiresAt > nowIso)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const unreadCount = all.filter((n) => !n.read).length;

  let filtered = all;
  if (params.category) {
    filtered = filtered.filter((n) => n.category === params.category);
  }
  if (params.status === "unread") {
    filtered = filtered.filter((n) => !n.read);
  } else if (params.status === "read") {
    filtered = filtered.filter((n) => n.read);
  }

  return {
    items: filtered.slice(0, params.limit ?? 50),
    unreadCount,
  };
}

export async function markNotificationRead(params: {
  notificationId: string;
  recipientUid: string;
}): Promise<boolean> {
  const db = getAdminDb();
  const ref = db.collection(COLLECTIONS.notifications).doc(params.notificationId);
  const snap = await ref.get();
  if (!snap.exists || snap.data()?.recipientUid !== params.recipientUid) {
    return false;
  }
  await ref.update({ read: true, readAt: nowTimestamp() });
  return true;
}

export async function markAllNotificationsRead(
  recipientUid: string
): Promise<number> {
  const db = getAdminDb();
  const snap = await db
    .collection(COLLECTIONS.notifications)
    .where("recipientUid", "==", recipientUid)
    .where("read", "==", false)
    .limit(200)
    .get();

  if (snap.empty) return 0;
  const batch = db.batch();
  const now = nowTimestamp();
  for (const doc of snap.docs) {
    batch.update(doc.ref, { read: true, readAt: now });
  }
  await batch.commit();
  return snap.size;
}

export async function getNotificationPreferences(
  userId: string
): Promise<NotificationPreferencesDocument> {
  const db = getAdminDb();
  const snap = await db
    .collection(COLLECTIONS.notificationPreferences)
    .doc(userId)
    .get();
  if (!snap.exists) return DEFAULT_NOTIFICATION_PREFERENCES(userId);
  const d = snap.data() ?? {};
  const cats = (d.categories ?? {}) as Record<string, unknown>;
  const chs = (d.channels ?? {}) as Record<string, unknown>;
  return {
    id: userId,
    userId,
    categories: {
      academic: cats.academic !== false,
      classes_attendance: cats.classes_attendance !== false,
      lms: cats.lms !== false,
      institutional: cats.institutional !== false,
      financial: cats.financial !== false,
    },
    channels: {
      in_app: chs.in_app !== false,
      email: chs.email !== false,
      sms: Boolean(chs.sms),
    },
    smsPhoneE164: typeof d.smsPhoneE164 === "string" ? d.smsPhoneE164 : null,
    smsConsentGranted: Boolean(d.smsConsentGranted),
    preferredLanguage: d.preferredLanguage === "en" ? "en" : "es",
    updatedAt: toIsoString(d.updatedAt) ?? "",
  };
}

export async function updateNotificationPreferences(params: {
  userId: string;
  preferences: Omit<NotificationPreferencesDocument, "id" | "userId" | "updatedAt">;
}): Promise<NotificationPreferencesDocument> {
  const db = getAdminDb();
  await db
    .collection(COLLECTIONS.notificationPreferences)
    .doc(params.userId)
    .set(
      {
        userId: params.userId,
        ...params.preferences,
        updatedAt: nowTimestamp(),
      },
      { merge: true }
    );
  return getNotificationPreferences(params.userId);
}

export async function listNotificationDeliveryEvents(
  limit = 100
): Promise<NotificationDeliveryEventDocument[]> {
  const db = getAdminDb();
  const snap = await db
    .collection(COLLECTIONS.notificationDeliveryEvents)
    .limit(limit)
    .get();
  return snap.docs
    .map((doc) => {
      const d = doc.data();
      return {
        id: doc.id,
        idempotencyKey: String(d.idempotencyKey ?? doc.id),
        notificationId:
          typeof d.notificationId === "string" ? d.notificationId : null,
        recipientUid: String(d.recipientUid ?? ""),
        channel: (d.channel as NotificationDeliveryEventDocument["channel"]) ?? "email",
        status: (d.status as NotificationDeliveryEventDocument["status"]) ?? "queued",
        providerName: typeof d.providerName === "string" ? d.providerName : null,
        providerMessageId:
          typeof d.providerMessageId === "string" ? d.providerMessageId : null,
        attemptCount: Number(d.attemptCount ?? 1),
        lastError: typeof d.lastError === "string" ? d.lastError : null,
        createdAt: toIsoString(d.createdAt) ?? "",
        updatedAt: toIsoString(d.updatedAt) ?? "",
      };
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function listNotificationJobs(
  limit = 100
): Promise<NotificationJobDocument[]> {
  const db = getAdminDb();
  const snap = await db.collection(COLLECTIONS.notificationJobs).limit(limit).get();
  return snap.docs
    .map((doc) => {
      const d = doc.data();
      return {
        id: doc.id,
        idempotencyKey: String(d.idempotencyKey ?? doc.id),
        recipientUid: String(d.recipientUid ?? ""),
        recipientEmail:
          typeof d.recipientEmail === "string" ? d.recipientEmail : null,
        category: (d.category as NotificationCategory) ?? "institutional",
        channel: (d.channel as NotificationJobDocument["channel"]) ?? "email",
        title: String(d.title ?? ""),
        message: String(d.message ?? ""),
        htmlBody: typeof d.htmlBody === "string" ? d.htmlBody : null,
        isMandatory: Boolean(d.isMandatory),
        status: (d.status as NotificationJobDocument["status"]) ?? "queued",
        attempts: Number(d.attempts ?? 0),
        maxAttempts: Number(d.maxAttempts ?? 4),
        nextRetryAt: typeof d.nextRetryAt === "string" ? d.nextRetryAt : null,
        claimedByWorkerId:
          typeof d.claimedByWorkerId === "string" ? d.claimedByWorkerId : null,
        leaseExpiresAt:
          typeof d.leaseExpiresAt === "string" ? d.leaseExpiresAt : null,
        providerName:
          typeof d.providerName === "string" ? d.providerName : null,
        providerMessageId:
          typeof d.providerMessageId === "string" ? d.providerMessageId : null,
        lastError: typeof d.lastError === "string" ? d.lastError : null,
        createdAt: toIsoString(d.createdAt) ?? "",
        updatedAt: toIsoString(d.updatedAt) ?? "",
      };
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
