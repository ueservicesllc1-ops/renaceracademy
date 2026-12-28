import { getAdminDb } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { nowTimestamp } from "@/lib/firebase/timestamps";
import type { UserRole } from "@/lib/auth/roles";
import type { AnnouncementDocument } from "@/lib/db/communications-models";
import { canUserViewAnnouncement } from "./comms-engine";
import { createInAppNotification } from "@/lib/db/repositories/notifications.repository";
import { writeAuditLog } from "@/lib/db/repositories/audit-logs.repository";

export type ScheduledAnnouncementDecision =
  | "publish_now"
  | "expire_without_publishing"
  | "not_due_yet"
  | "ignore_status";

/**
 * Pure, deterministic evaluator for scheduled announcements.
 * - Archived, draft, published, or expired records are ignored.
 * - Announcements whose `expiresAt <= nowIso` are expired without ever being published.
 * - Announcements whose `scheduledFor <= nowIso` are published.
 */
export function evaluateScheduledAnnouncement(
  announcement: Pick<AnnouncementDocument, "status" | "scheduledFor" | "expiresAt">,
  nowIso: string
): ScheduledAnnouncementDecision {
  if (announcement.status !== "scheduled") {
    return "ignore_status";
  }
  if (announcement.expiresAt && announcement.expiresAt <= nowIso) {
    return "expire_without_publishing";
  }
  if (announcement.scheduledFor && announcement.scheduledFor <= nowIso) {
    return "publish_now";
  }
  return "not_due_yet";
}

export interface AnnouncementSchedulerSummary {
  scannedCount: number;
  publishedCount: number;
  expiredWithoutPublishingCount: number;
  notificationsCreatedCount: number;
}

/**
 * Transactional scheduler that publishes due `scheduled` announcements,
 * expires stale announcements without publishing them, and emits idempotent
 * audience-targeted notifications.
 */
export async function runScheduledAnnouncementPublication(
  nowIsoOverride?: string
): Promise<AnnouncementSchedulerSummary> {
  const db = getAdminDb();
  const nowIso = nowIsoOverride ?? new Date().toISOString();

  const snap = await db
    .collection(COLLECTIONS.announcements)
    .where("status", "==", "scheduled")
    .limit(100)
    .get();

  let publishedCount = 0;
  let expiredWithoutPublishingCount = 0;
  let notificationsCreatedCount = 0;

  // Load active users once if any announcement becomes published
  let cachedUsers: Array<{ uid: string; role: UserRole; preferredLanguage: "es" | "en" }> | null =
    null;

  for (const doc of snap.docs) {
    const decision = await db.runTransaction(async (tx) => {
      const fresh = await tx.get(doc.ref);
      if (!fresh.exists) return { action: "ignore_status" as const, data: null };
      const d = fresh.data() ?? {};
      const ann = {
        id: fresh.id,
        titleEs: String(d.titleEs ?? ""),
        titleEn: String(d.titleEn ?? ""),
        bodyEs: String(d.bodyEs ?? ""),
        bodyEn: String(d.bodyEn ?? ""),
        category: d.category ?? "institutional",
        important: Boolean(d.important),
        status: d.status as AnnouncementDocument["status"],
        targetRoles: Array.isArray(d.targetRoles) ? (d.targetRoles as UserRole[]) : [],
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
        publishedAt: null,
        expiresAt: typeof d.expiresAt === "string" ? d.expiresAt : null,
        createdByUid: String(d.createdByUid ?? ""),
        publishedByUid: null,
        createdAt: "",
        updatedAt: "",
      } as AnnouncementDocument;

      const evalDecision = evaluateScheduledAnnouncement(ann, nowIso);
      if (evalDecision === "expire_without_publishing") {
        tx.update(doc.ref, { status: "expired", updatedAt: nowTimestamp() });
        return { action: evalDecision, data: ann };
      }
      if (evalDecision === "publish_now") {
        const now = nowTimestamp();
        tx.update(doc.ref, {
          status: "published",
          publishedAt: now,
          publishedByUid: "cron:publish-announcements",
          updatedAt: now,
        });
        return {
          action: evalDecision,
          data: { ...ann, status: "published" as const, publishedAt: nowIso },
        };
      }
      return { action: evalDecision, data: null };
    });

    if (decision.action === "expire_without_publishing" && decision.data) {
      expiredWithoutPublishingCount += 1;
      await writeAuditLog({
        action: "announcement.archived",
        actorUid: "cron:publish-announcements",
        actorRole: "system",
        targetCollection: COLLECTIONS.announcements,
        targetId: decision.data.id,
        summary: `Scheduled announcement "${decision.data.titleEn}" expired prior to publication`,
        metadata: { expiresAt: decision.data.expiresAt },
      });
      continue;
    }

    if (decision.action === "publish_now" && decision.data) {
      publishedCount += 1;
      const ann = decision.data;

      await writeAuditLog({
        action: "announcement.published",
        actorUid: "cron:publish-announcements",
        actorRole: "system",
        targetCollection: COLLECTIONS.announcements,
        targetId: ann.id,
        summary: `Automatically published scheduled announcement "${ann.titleEn}"`,
        metadata: { targetRoles: ann.targetRoles },
      });

      if (!cachedUsers) {
        const usersSnap = await db
          .collection(COLLECTIONS.users)
          .where("accountStatus", "==", "active")
          .limit(300)
          .get();
        cachedUsers = usersSnap.docs.map((u) => {
          const ud = u.data();
          return {
            uid: u.id,
            role: ud.role as UserRole,
            preferredLanguage: ud.preferredLanguage === "en" ? "en" : "es",
          };
        });
      }

      for (const recipient of cachedUsers) {
        if (
          !canUserViewAnnouncement({
            userRole: recipient.role,
            announcement: ann,
            nowIso,
          })
        ) {
          continue;
        }
        const title =
          recipient.preferredLanguage === "es" ? ann.titleEs : ann.titleEn;
        const body =
          recipient.preferredLanguage === "es" ? ann.bodyEs : ann.bodyEn;

        await createInAppNotification({
          idempotencyKey: `ann_pub_${ann.id}_${recipient.uid}`,
          recipientUid: recipient.uid,
          category: ann.category,
          priority: ann.important ? "high" : "normal",
          type: "institutional.announcement",
          title,
          message: body.slice(0, 220),
          relatedEntityType: "announcement",
          relatedEntityId: ann.id,
        }).catch(() => undefined);
        notificationsCreatedCount += 1;
      }
    }
  }

  return {
    scannedCount: snap.size,
    publishedCount,
    expiredWithoutPublishingCount,
    notificationsCreatedCount,
  };
}
