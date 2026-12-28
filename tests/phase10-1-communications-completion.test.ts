import test from "node:test";
import assert from "node:assert/strict";
import {
  computeExponentialBackoffMs,
  computeJobOutcomeAfterAttempt,
  evaluateJobClaimEligibility,
} from "../src/lib/communications/delivery-worker";
import { evaluateScheduledAnnouncement } from "../src/lib/communications/announcement-scheduler";
import { sendMessageSchema } from "../src/lib/db/communications-models";
import { sendEmailViaProvider, sendSmsViaProvider } from "../src/lib/communications/providers";
import { verifyBearerCronSecret } from "../src/lib/finance/providers";

test("Notification worker job claiming enforces lease protection, backoff window, and terminal states", () => {
  const now = "2026-09-10T12:00:00.000Z";

  // Queued job is claimable
  assert.equal(
    evaluateJobClaimEligibility(
      { status: "queued", attempts: 0, maxAttempts: 4, nextRetryAt: null, leaseExpiresAt: null },
      now
    ).claimable,
    true
  );

  // Actively leased processing job cannot be claimed concurrently
  assert.equal(
    evaluateJobClaimEligibility(
      {
        status: "processing",
        attempts: 1,
        maxAttempts: 4,
        nextRetryAt: null,
        leaseExpiresAt: "2026-09-10T12:02:00.000Z",
      },
      now
    ).claimable,
    false
  );

  // Expired lease processing job IS recoverable
  assert.equal(
    evaluateJobClaimEligibility(
      {
        status: "processing",
        attempts: 1,
        maxAttempts: 4,
        nextRetryAt: null,
        leaseExpiresAt: "2026-09-10T11:58:00.000Z",
      },
      now
    ).claimable,
    true
  );

  // Failed job waiting for backoff is NOT claimable yet
  assert.equal(
    evaluateJobClaimEligibility(
      {
        status: "failed",
        attempts: 1,
        maxAttempts: 4,
        nextRetryAt: "2026-09-10T12:05:00.000Z",
        leaseExpiresAt: null,
      },
      now
    ).claimable,
    false
  );

  // Terminal states are never re-claimed
  assert.equal(
    evaluateJobClaimEligibility(
      { status: "delivered", attempts: 1, maxAttempts: 4, nextRetryAt: null, leaseExpiresAt: null },
      now
    ).claimable,
    false
  );
  assert.equal(
    evaluateJobClaimEligibility(
      { status: "permanently_failed", attempts: 4, maxAttempts: 4, nextRetryAt: null, leaseExpiresAt: null },
      now
    ).claimable,
    false
  );
});

test("Notification worker exponential backoff, permanent failure cap, and unconfigured-provider queueing work cleanly", () => {
  assert.equal(computeExponentialBackoffMs(1), 60_000);
  assert.equal(computeExponentialBackoffMs(2), 300_000);
  assert.equal(computeExponentialBackoffMs(3), 900_000);
  assert.equal(computeExponentialBackoffMs(4), 3_600_000);

  const nowMs = Date.parse("2026-09-10T12:00:00.000Z");

  // Unconfigured provider preserves job as queued without burning retries
  const unconfigured = computeJobOutcomeAfterAttempt({
    configured: false,
    accepted: false,
    currentAttempts: 0,
    maxAttempts: 4,
    nowMs,
  });
  assert.equal(unconfigured.nextStatus, "queued");
  assert.equal(unconfigured.nextAttempts, 0);
  assert.equal(unconfigured.awaitingConfiguration, true);

  // Retryable failure schedules backoff
  const retryable = computeJobOutcomeAfterAttempt({
    configured: true,
    accepted: false,
    currentAttempts: 1,
    maxAttempts: 4,
    nowMs,
  });
  assert.equal(retryable.nextStatus, "failed");
  assert.equal(retryable.nextAttempts, 2);
  assert.equal(retryable.nextRetryAt, "2026-09-10T12:05:00.000Z");

  // Exhausting maxAttempts transitions to permanently_failed (prevents infinite loops)
  const permanent = computeJobOutcomeAfterAttempt({
    configured: true,
    accepted: false,
    currentAttempts: 3,
    maxAttempts: 4,
    nowMs,
  });
  assert.equal(permanent.nextStatus, "permanently_failed");
  assert.equal(permanent.nextRetryAt, null);

  // Accepted provider response marks delivered
  const delivered = computeJobOutcomeAfterAttempt({
    configured: true,
    accepted: true,
    currentAttempts: 0,
    maxAttempts: 4,
    nowMs,
  });
  assert.equal(delivered.nextStatus, "delivered");
});

test("Scheduled announcement evaluator publishes due items, expires stale items without publishing, and ignores archived/published", () => {
  const now = "2026-09-15T10:00:00.000Z";

  // Due scheduled announcement -> publish_now
  assert.equal(
    evaluateScheduledAnnouncement(
      {
        status: "scheduled",
        scheduledFor: "2026-09-15T09:00:00.000Z",
        expiresAt: "2026-09-30T00:00:00.000Z",
      },
      now
    ),
    "publish_now"
  );

  // Expired before publication -> expire_without_publishing
  assert.equal(
    evaluateScheduledAnnouncement(
      {
        status: "scheduled",
        scheduledFor: "2026-09-15T09:00:00.000Z",
        expiresAt: "2026-09-14T23:59:59.000Z",
      },
      now
    ),
    "expire_without_publishing"
  );

  // Future scheduled -> not_due_yet
  assert.equal(
    evaluateScheduledAnnouncement(
      {
        status: "scheduled",
        scheduledFor: "2026-09-20T09:00:00.000Z",
        expiresAt: null,
      },
      now
    ),
    "not_due_yet"
  );

  // Already published or archived -> ignore_status (prevents duplicate publication)
  assert.equal(
    evaluateScheduledAnnouncement(
      { status: "published", scheduledFor: "2026-09-01T00:00:00Z", expiresAt: null },
      now
    ),
    "ignore_status"
  );
  assert.equal(
    evaluateScheduledAnnouncement(
      { status: "archived", scheduledFor: "2026-09-01T00:00:00Z", expiresAt: null },
      now
    ),
    "ignore_status"
  );
});

test("Messaging schema validation, provider error handling, and cron bearer auth work strictly", async () => {
  assert.equal(sendMessageSchema.safeParse({ body: "   " }).success, false);
  assert.equal(sendMessageSchema.safeParse({ body: "Hello professor" }).success, true);

  // Email provider network failure does not claim delivery
  const emailErr = await sendEmailViaProvider({
    to: "student@example.com",
    subject: "Test",
    htmlBody: "<p>Test</p>",
    textBody: "Test",
    idempotencyKey: "k-err",
    apiKeyOverride: "re_test",
    fromAddressOverride: "no-reply@renacer.example",
    fetchImpl: async () => {
      throw new Error("Connection reset");
    },
  });
  assert.equal(emailErr.accepted, false);

  // SMS provider HTTP 400 error does not claim delivery
  const smsErr = await sendSmsViaProvider({
    toPhoneE164: "+15551234567",
    body: "Alert",
    enabledOverride: true,
    accountSidOverride: "AC123",
    authTokenOverride: "tok",
    fromNumberOverride: "+15550001111",
    fetchImpl: async () =>
      new Response(JSON.stringify({ message: "Unverified number" }), { status: 400 }),
  });
  assert.equal(smsErr.accepted, false);

  assert.equal(verifyBearerCronSecret("Bearer cron-secret-123456", "cron-secret-123456"), true);
  assert.equal(verifyBearerCronSecret("Bearer bad", "cron-secret-123456"), false);
});
