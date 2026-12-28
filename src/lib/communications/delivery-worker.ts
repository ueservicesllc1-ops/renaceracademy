import { getAdminDb } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { nowTimestamp, toIsoString } from "@/lib/firebase/timestamps";
import type {
  NotificationCategory,
  NotificationJobDocument,
  NotificationJobStatus,
} from "@/lib/db/communications-models";
import { shouldDeliverChannel } from "./comms-engine";
import { sendEmailViaProvider, sendSmsViaProvider } from "./providers";
import { getNotificationPreferences } from "@/lib/db/repositories/notifications.repository";

/**
 * Controlled exponential backoff schedule (in milliseconds):
 * Attempt 1 -> 60s, Attempt 2 -> 300s (5m), Attempt 3 -> 900s (15m), Attempt 4+ -> 3600s (1h).
 */
export function computeExponentialBackoffMs(attempts: number): number {
  const safeAttempt = Math.max(1, attempts);
  const scheduleMs = [60_000, 300_000, 900_000, 3_600_000];
  return scheduleMs[Math.min(safeAttempt - 1, scheduleMs.length - 1)];
}

/**
 * Pure eligibility evaluator for safe job claiming and expired lease recovery.
 */
export function evaluateJobClaimEligibility(
  job: Pick<
    NotificationJobDocument,
    "status" | "attempts" | "maxAttempts" | "nextRetryAt" | "leaseExpiresAt"
  >,
  nowIso: string
): { claimable: boolean; reason: string } {
  if (job.status === "delivered" || job.status === "permanently_failed") {
    return { claimable: false, reason: `Terminal state: ${job.status}` };
  }

  if (job.attempts >= job.maxAttempts) {
    return { claimable: false, reason: "Max attempts exhausted" };
  }

  if (job.status === "queued") {
    return { claimable: true, reason: "Queued job ready" };
  }

  if (job.status === "failed") {
    if (!job.nextRetryAt || job.nextRetryAt <= nowIso) {
      return { claimable: true, reason: "Retry backoff elapsed" };
    }
    return { claimable: false, reason: "Waiting for retry backoff window" };
  }

  if (job.status === "processing") {
    if (job.leaseExpiresAt && job.leaseExpiresAt <= nowIso) {
      return { claimable: true, reason: "Expired worker lease recovered" };
    }
    return { claimable: false, reason: "Currently leased by active worker" };
  }

  return { claimable: false, reason: "Unrecognized status" };
}

/**
 * Pure outcome transition calculator after a provider attempt.
 * - Unconfigured provider preserves the job as `queued` without burning retry attempts.
 * - Accepted delivery transitions to `delivered`.
 * - Failures increment attempts and transition to `permanently_failed` once `maxAttempts` is reached.
 */
export function computeJobOutcomeAfterAttempt(params: {
  configured: boolean;
  accepted: boolean;
  currentAttempts: number;
  maxAttempts: number;
  nowMs: number;
  error?: string;
}): {
  nextStatus: NotificationJobStatus;
  nextAttempts: number;
  nextRetryAt: string | null;
  awaitingConfiguration: boolean;
} {
  if (!params.configured) {
    return {
      nextStatus: "queued",
      nextAttempts: params.currentAttempts,
      nextRetryAt: null,
      awaitingConfiguration: true,
    };
  }

  if (params.accepted) {
    return {
      nextStatus: "delivered",
      nextAttempts: params.currentAttempts + 1,
      nextRetryAt: null,
      awaitingConfiguration: false,
    };
  }

  const nextAttempts = params.currentAttempts + 1;
  if (nextAttempts >= params.maxAttempts) {
    return {
      nextStatus: "permanently_failed",
      nextAttempts,
      nextRetryAt: null,
      awaitingConfiguration: false,
    };
  }

  const backoffMs = computeExponentialBackoffMs(nextAttempts);
  return {
    nextStatus: "failed",
    nextAttempts,
    nextRetryAt: new Date(params.nowMs + backoffMs).toISOString(),
    awaitingConfiguration: false,
  };
}

export interface WorkerExecutionSummary {
  workerId: string;
  scannedCount: number;
  claimedCount: number;
  deliveredCount: number;
  failedRetryableCount: number;
  permanentlyFailedCount: number;
  awaitingConfigurationCount: number;
  skippedPreferenceCount: number;
}

/**
 * Processes queued/retryable `notificationJobs` with transactional lease claiming
 * so concurrent worker runs cannot duplicate external deliveries.
 */
export async function processNotificationJobs(params?: {
  workerId?: string;
  batchSize?: number;
  leaseDurationMs?: number;
}): Promise<WorkerExecutionSummary> {
  const db = getAdminDb();
  const workerId = params?.workerId ?? `worker_${Date.now()}`;
  const batchSize = Math.min(50, Math.max(1, params?.batchSize ?? 25));
  const leaseDurationMs = params?.leaseDurationMs ?? 120_000;
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();

  const snap = await db
    .collection(COLLECTIONS.notificationJobs)
    .limit(batchSize)
    .get();

  let claimedCount = 0;
  let deliveredCount = 0;
  let failedRetryableCount = 0;
  let permanentlyFailedCount = 0;
  let awaitingConfigurationCount = 0;
  let skippedPreferenceCount = 0;

  for (const doc of snap.docs) {
    const jobRef = doc.ref;
    const claimedJob = await db.runTransaction(async (tx) => {
      const fresh = await tx.get(jobRef);
      if (!fresh.exists) return null;
      const d = fresh.data() ?? {};

      const job: NotificationJobDocument = {
        id: fresh.id,
        idempotencyKey: String(d.idempotencyKey ?? fresh.id),
        recipientUid: String(d.recipientUid ?? ""),
        recipientEmail:
          typeof d.recipientEmail === "string" ? d.recipientEmail : null,
        category: (d.category as NotificationCategory) ?? "institutional",
        channel: (d.channel as NotificationJobDocument["channel"]) ?? "email",
        title: String(d.title ?? ""),
        message: String(d.message ?? ""),
        htmlBody: typeof d.htmlBody === "string" ? d.htmlBody : null,
        isMandatory: Boolean(d.isMandatory),
        status: (d.status as NotificationJobStatus) ?? "queued",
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
        createdAt: toIsoString(d.createdAt) ?? nowIso,
        updatedAt: toIsoString(d.updatedAt) ?? nowIso,
      };

      const elig = evaluateJobClaimEligibility(job, nowIso);
      if (!elig.claimable) return null;

      const leaseUntil = new Date(nowMs + leaseDurationMs).toISOString();
      tx.update(jobRef, {
        status: "processing",
        claimedByWorkerId: workerId,
        leaseExpiresAt: leaseUntil,
        updatedAt: nowTimestamp(),
      });
      return job;
    });

    if (!claimedJob) continue;
    claimedCount += 1;

    const prefs = await getNotificationPreferences(claimedJob.recipientUid);
    const allowed = shouldDeliverChannel({
      preferences: prefs,
      category: claimedJob.category,
      channel: claimedJob.channel,
      isMandatory: claimedJob.isMandatory,
    });

    if (!allowed) {
      skippedPreferenceCount += 1;
      await jobRef.update({
        status: "delivered",
        claimedByWorkerId: null,
        leaseExpiresAt: null,
        lastError: "Skipped by user notification preference",
        updatedAt: nowTimestamp(),
      });
      continue;
    }

    let providerRes: {
      configured: boolean;
      accepted: boolean;
      providerName: string;
      providerMessageId: string | null;
      error?: string;
    };

    if (claimedJob.channel === "email") {
      if (!claimedJob.recipientEmail) {
        providerRes = {
          configured: true,
          accepted: false,
          providerName: "resend",
          providerMessageId: null,
          error: "Missing recipient email address",
        };
      } else {
        providerRes = await sendEmailViaProvider({
          to: claimedJob.recipientEmail,
          subject: claimedJob.title,
          htmlBody: claimedJob.htmlBody ?? `<p>${claimedJob.message}</p>`,
          textBody: claimedJob.message,
          idempotencyKey: claimedJob.idempotencyKey,
        });
      }
    } else if (claimedJob.channel === "sms") {
      providerRes = await sendSmsViaProvider({
        toPhoneE164: prefs.smsPhoneE164 ?? "",
        body: `${claimedJob.title}: ${claimedJob.message}`,
      });
    } else {
      providerRes = {
        configured: true,
        accepted: true,
        providerName: "in_app_firestore",
        providerMessageId: claimedJob.id,
      };
    }

    const outcome = computeJobOutcomeAfterAttempt({
      configured: providerRes.configured,
      accepted: providerRes.accepted,
      currentAttempts: claimedJob.attempts,
      maxAttempts: claimedJob.maxAttempts,
      nowMs: Date.now(),
      error: providerRes.error,
    });

    if (outcome.awaitingConfiguration) {
      awaitingConfigurationCount += 1;
    } else if (outcome.nextStatus === "delivered") {
      deliveredCount += 1;
    } else if (outcome.nextStatus === "permanently_failed") {
      permanentlyFailedCount += 1;
    } else {
      failedRetryableCount += 1;
    }

    await jobRef.update({
      status: outcome.nextStatus,
      attempts: outcome.nextAttempts,
      nextRetryAt: outcome.nextRetryAt,
      claimedByWorkerId: null,
      leaseExpiresAt: null,
      providerName: providerRes.providerName,
      providerMessageId: providerRes.providerMessageId,
      lastError: providerRes.error ?? null,
      updatedAt: nowTimestamp(),
    });

    await db.collection(COLLECTIONS.notificationDeliveryEvents).add({
      idempotencyKey: `${claimedJob.idempotencyKey}_att${outcome.nextAttempts}`,
      notificationId: null,
      recipientUid: claimedJob.recipientUid,
      channel: claimedJob.channel,
      status: outcome.awaitingConfiguration
        ? "provider_unconfigured"
        : outcome.nextStatus === "delivered"
          ? "sent"
          : "failed",
      providerName: providerRes.providerName,
      providerMessageId: providerRes.providerMessageId,
      attemptCount: outcome.nextAttempts,
      lastError: providerRes.error ?? null,
      createdAt: nowTimestamp(),
      updatedAt: nowTimestamp(),
    });
  }

  return {
    workerId,
    scannedCount: snap.size,
    claimedCount,
    deliveredCount,
    failedRetryableCount,
    permanentlyFailedCount,
    awaitingConfigurationCount,
    skippedPreferenceCount,
  };
}
