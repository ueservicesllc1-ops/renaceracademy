import { getAdminDb } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { nowTimestamp, toIsoString } from "@/lib/firebase/timestamps";
import type { UserRole } from "@/lib/auth/roles";
import type {
  AnnouncementDocument,
  AnnouncementStatus,
  ConversationDocument,
  MessageDocument,
  NotificationCategory,
  NotificationTemplateDocument,
} from "@/lib/db/communications-models";
import { writeAuditLog } from "./audit-logs.repository";

function mapAnnouncement(
  id: string,
  d: Record<string, unknown>
): AnnouncementDocument {
  return {
    id,
    titleEs: String(d.titleEs ?? ""),
    titleEn: String(d.titleEn ?? ""),
    bodyEs: String(d.bodyEs ?? ""),
    bodyEn: String(d.bodyEn ?? ""),
    category: (d.category as NotificationCategory) ?? "institutional",
    important: Boolean(d.important),
    status: (d.status as AnnouncementStatus) ?? "draft",
    targetRoles: Array.isArray(d.targetRoles)
      ? (d.targetRoles as UserRole[])
      : [],
    targetProgramIds: Array.isArray(d.targetProgramIds)
      ? d.targetProgramIds.map(String)
      : [],
    targetAcademicPeriodIds: Array.isArray(d.targetAcademicPeriodIds)
      ? d.targetAcademicPeriodIds.map(String)
      : [],
    targetClassGroupIds: Array.isArray(d.targetClassGroupIds)
      ? d.targetClassGroupIds.map(String)
      : [],
    scheduledFor: typeof d.scheduledFor === "string" ? d.scheduledFor : null,
    publishedAt: toIsoString(d.publishedAt),
    expiresAt: typeof d.expiresAt === "string" ? d.expiresAt : null,
    createdByUid: String(d.createdByUid ?? ""),
    publishedByUid:
      typeof d.publishedByUid === "string" ? d.publishedByUid : null,
    createdAt: toIsoString(d.createdAt) ?? "",
    updatedAt: toIsoString(d.updatedAt) ?? "",
  };
}

export async function listAnnouncements(filters?: {
  status?: AnnouncementStatus;
  limit?: number;
}): Promise<AnnouncementDocument[]> {
  const db = getAdminDb();
  const snap = await db
    .collection(COLLECTIONS.announcements)
    .limit(filters?.limit ?? 150)
    .get();
  let items = snap.docs.map((doc) => mapAnnouncement(doc.id, doc.data()));
  if (filters?.status) items = items.filter((a) => a.status === filters.status);
  return items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function createAnnouncement(params: {
  actorUid: string;
  actorRole: UserRole;
  input: Omit<
    AnnouncementDocument,
    "id" | "publishedAt" | "createdByUid" | "publishedByUid" | "createdAt" | "updatedAt"
  >;
}): Promise<AnnouncementDocument> {
  const db = getAdminDb();
  const ref = db.collection(COLLECTIONS.announcements).doc();
  const now = nowTimestamp();
  const isPublished = params.input.status === "published";

  await ref.set({
    ...params.input,
    publishedAt: isPublished ? now : null,
    createdByUid: params.actorUid,
    publishedByUid: isPublished ? params.actorUid : null,
    createdAt: now,
    updatedAt: now,
  });

  await writeAuditLog({
    action: isPublished ? "announcement.published" : "announcement.created",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.announcements,
    targetId: ref.id,
    summary: `Created announcement "${params.input.titleEn}" (${params.input.status})`,
    metadata: {
      targetRoles: params.input.targetRoles,
      status: params.input.status,
    },
  });

  const snap = await ref.get();
  return mapAnnouncement(snap.id, snap.data() ?? {});
}

export async function updateAnnouncementStatus(params: {
  announcementId: string;
  status: AnnouncementStatus;
  scheduledFor?: string | null;
  expiresAt?: string | null;
  actorUid: string;
  actorRole: UserRole;
}): Promise<AnnouncementDocument> {
  const db = getAdminDb();
  const ref = db.collection(COLLECTIONS.announcements).doc(params.announcementId);
  const snap = await ref.get();
  if (!snap.exists) throw new Error("Announcement not found");

  const now = nowTimestamp();
  const patch: Record<string, unknown> = {
    status: params.status,
    updatedAt: now,
  };
  if (params.scheduledFor !== undefined) patch.scheduledFor = params.scheduledFor;
  if (params.expiresAt !== undefined) patch.expiresAt = params.expiresAt;
  if (params.status === "published") {
    patch.publishedAt = now;
    patch.publishedByUid = params.actorUid;
  }

  await ref.update(patch);

  await writeAuditLog({
    action:
      params.status === "published"
        ? "announcement.published"
        : "announcement.archived",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.announcements,
    targetId: params.announcementId,
    summary: `Updated announcement status to ${params.status}`,
    metadata: { status: params.status },
  });

  const updated = await ref.get();
  return mapAnnouncement(updated.id, updated.data() ?? {});
}

export async function listNotificationTemplates(): Promise<
  NotificationTemplateDocument[]
> {
  const db = getAdminDb();
  const snap = await db
    .collection(COLLECTIONS.notificationTemplates)
    .limit(150)
    .get();
  return snap.docs
    .map((doc) => {
      const d = doc.data();
      return {
        id: doc.id,
        code: String(d.code ?? doc.id),
        name: String(d.name ?? ""),
        category: (d.category as NotificationCategory) ?? "institutional",
        subjectEs: String(d.subjectEs ?? ""),
        subjectEn: String(d.subjectEn ?? ""),
        bodyEs: String(d.bodyEs ?? ""),
        bodyEn: String(d.bodyEn ?? ""),
        allowedVariables: Array.isArray(d.allowedVariables)
          ? d.allowedVariables.map(String)
          : [],
        status: (d.status === "active" ? "active" : "draft") as "active" | "draft",
        updatedByUid: String(d.updatedByUid ?? ""),
        createdAt: toIsoString(d.createdAt) ?? "",
        updatedAt: toIsoString(d.updatedAt) ?? "",
      };
    })
    .sort((a, b) => a.code.localeCompare(b.code));
}

export async function saveNotificationTemplate(params: {
  actorUid: string;
  actorRole: UserRole;
  input: Omit<
    NotificationTemplateDocument,
    "id" | "updatedByUid" | "createdAt" | "updatedAt"
  >;
}): Promise<NotificationTemplateDocument> {
  const db = getAdminDb();
  const ref = db
    .collection(COLLECTIONS.notificationTemplates)
    .doc(params.input.code);
  const existing = await ref.get();
  const now = nowTimestamp();

  await ref.set(
    {
      ...params.input,
      updatedByUid: params.actorUid,
      createdAt: existing.exists ? existing.data()?.createdAt ?? now : now,
      updatedAt: now,
    },
    { merge: true }
  );

  await writeAuditLog({
    action: "template.saved",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.notificationTemplates,
    targetId: params.input.code,
    summary: `Saved communication template ${params.input.code} (${params.input.status})`,
    metadata: { category: params.input.category, status: params.input.status },
  });

  const list = await listNotificationTemplates();
  return list.find((t) => t.id === params.input.code)!;
}

export async function listUserConversations(
  userId: string
): Promise<ConversationDocument[]> {
  const db = getAdminDb();
  const snap = await db
    .collection(COLLECTIONS.conversations)
    .where("participantUids", "array-contains", userId)
    .limit(100)
    .get();

  return snap.docs
    .map((doc) => {
      const d = doc.data();
      return {
        id: doc.id,
        subject: String(d.subject ?? ""),
        conversationType:
          d.conversationType === "authorized_group"
            ? "authorized_group"
            : "direct",
        participantUids: Array.isArray(d.participantUids)
          ? d.participantUids.map(String)
          : [],
        relatedStudentId:
          typeof d.relatedStudentId === "string" ? d.relatedStudentId : null,
        relatedClassGroupId:
          typeof d.relatedClassGroupId === "string"
            ? d.relatedClassGroupId
            : null,
        lastMessagePreview: String(d.lastMessagePreview ?? ""),
        lastMessageAt: toIsoString(d.lastMessageAt),
        archivedByUids: Array.isArray(d.archivedByUids)
          ? d.archivedByUids.map(String)
          : [],
        createdByUid: String(d.createdByUid ?? ""),
        createdAt: toIsoString(d.createdAt) ?? "",
        updatedAt: toIsoString(d.updatedAt) ?? "",
      } as ConversationDocument;
    })
    .sort((a, b) =>
      (b.lastMessageAt ?? b.createdAt).localeCompare(
        a.lastMessageAt ?? a.createdAt
      )
    );
}

export async function createConversationWithInitialMessage(params: {
  senderUid: string;
  senderRole: UserRole;
  recipientUids: string[];
  subject: string;
  relatedStudentId: string | null;
  relatedClassGroupId: string | null;
  initialMessage: string;
}): Promise<ConversationDocument> {
  const db = getAdminDb();
  const participantUids = Array.from(
    new Set([params.senderUid, ...params.recipientUids])
  );
  const convRef = db.collection(COLLECTIONS.conversations).doc();
  const msgRef = db.collection(COLLECTIONS.messages).doc();
  const now = nowTimestamp();
  const preview = params.initialMessage.slice(0, 120);

  const batch = db.batch();
  batch.set(convRef, {
    subject: params.subject,
    conversationType: participantUids.length > 2 ? "authorized_group" : "direct",
    participantUids,
    relatedStudentId: params.relatedStudentId,
    relatedClassGroupId: params.relatedClassGroupId,
    lastMessagePreview: preview,
    lastMessageAt: now,
    archivedByUids: [],
    createdByUid: params.senderUid,
    createdAt: now,
    updatedAt: now,
  });
  batch.set(msgRef, {
    conversationId: convRef.id,
    participantUids,
    senderUid: params.senderUid,
    senderRole: params.senderRole,
    body: params.initialMessage,
    readByUids: [params.senderUid],
    createdAt: now,
  });
  await batch.commit();

  await writeAuditLog({
    action: "conversation.created",
    actorUid: params.senderUid,
    actorRole: params.senderRole,
    targetCollection: COLLECTIONS.conversations,
    targetId: convRef.id,
    summary: `Started internal conversation "${params.subject}"`,
    metadata: { participantCount: participantUids.length },
  });

  const list = await listUserConversations(params.senderUid);
  return list.find((c) => c.id === convRef.id)!;
}

export async function listConversationMessages(
  conversationId: string,
  limit = 100
): Promise<MessageDocument[]> {
  const db = getAdminDb();
  const safeLimit = Math.min(200, Math.max(1, limit));
  const snap = await db
    .collection(COLLECTIONS.messages)
    .where("conversationId", "==", conversationId)
    .limit(safeLimit)
    .get();
  return snap.docs
    .map((doc) => {
      const d = doc.data();
      return {
        id: doc.id,
        conversationId: String(d.conversationId ?? conversationId),
        participantUids: Array.isArray(d.participantUids)
          ? d.participantUids.map(String)
          : [],
        senderUid: String(d.senderUid ?? ""),
        senderRole: (d.senderRole as UserRole) ?? "student",
        body: String(d.body ?? ""),
        readByUids: Array.isArray(d.readByUids) ? d.readByUids.map(String) : [],
        createdAt: toIsoString(d.createdAt) ?? "",
      };
    })
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export async function markConversationMessagesRead(params: {
  conversationId: string;
  userId: string;
}): Promise<number> {
  const db = getAdminDb();
  const snap = await db
    .collection(COLLECTIONS.messages)
    .where("conversationId", "==", params.conversationId)
    .limit(200)
    .get();

  const batch = db.batch();
  let updated = 0;
  for (const doc of snap.docs) {
    const readBy = Array.isArray(doc.data().readByUids)
      ? (doc.data().readByUids as string[])
      : [];
    if (!readBy.includes(params.userId)) {
      batch.update(doc.ref, { readByUids: [...readBy, params.userId] });
      updated += 1;
    }
  }
  if (updated > 0) {
    await batch.commit();
  }
  return updated;
}

export async function appendMessageToConversation(params: {
  conversationId: string;
  senderUid: string;
  senderRole: UserRole;
  body: string;
}): Promise<MessageDocument> {
  const db = getAdminDb();
  const convRef = db.collection(COLLECTIONS.conversations).doc(params.conversationId);
  const convSnap = await convRef.get();
  if (!convSnap.exists) throw new Error("Conversation not found");
  const participantUids = Array.isArray(convSnap.data()?.participantUids)
    ? (convSnap.data()?.participantUids as string[])
    : [];

  if (!participantUids.includes(params.senderUid)) {
    throw new Error("You are not a participant in this conversation");
  }

  const msgRef = db.collection(COLLECTIONS.messages).doc();
  const now = nowTimestamp();
  const batch = db.batch();
  batch.set(msgRef, {
    conversationId: params.conversationId,
    participantUids,
    senderUid: params.senderUid,
    senderRole: params.senderRole,
    body: params.body,
    readByUids: [params.senderUid],
    createdAt: now,
  });
  batch.update(convRef, {
    lastMessagePreview: params.body.slice(0, 120),
    lastMessageAt: now,
    updatedAt: now,
  });
  await batch.commit();

  return {
    id: msgRef.id,
    conversationId: params.conversationId,
    participantUids,
    senderUid: params.senderUid,
    senderRole: params.senderRole,
    body: params.body,
    readByUids: [params.senderUid],
    createdAt: new Date().toISOString(),
  };
}
