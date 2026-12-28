import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  executePayPalRefund,
  executeStripeRefund,
  verifyBearerCronSecret,
  verifyPayPalWebhookSignature,
} from "../src/lib/finance/providers";
import {
  computeNextMonthlyBillingDate,
  planMonthlyInvoiceForSchedule,
} from "../src/lib/finance/recurring-billing";
import {
  calculateInvoiceBalance,
  validateRefundAmount,
} from "../src/lib/finance/billing-engine";
import type {
  BillingAccountDocument,
  BillingScheduleDocument,
  StudentDiscountAssignmentDocument,
} from "../src/lib/db/finance-models";

function makePayPalHeaders(overrides?: Record<string, string>): Headers {
  return new Headers({
    "paypal-transmission-id": "tx-paypal-001",
    "paypal-transmission-time": "2026-09-01T10:00:00Z",
    "paypal-transmission-sig": "base64-sig-abc",
    "paypal-cert-url": "https://api.sandbox.paypal.com/v1/notifications/certs/CERT-1",
    "paypal-auth-algo": "SHA256withRSA",
    ...(overrides ?? {}),
  });
}

test("PayPal official webhook signature verification accepts SUCCESS and rejects invalid, missing, wrong webhook ID, and provider errors", async () => {
  const rawBody = JSON.stringify({
    id: "WH-EVT-001",
    event_type: "PAYMENT.CAPTURE.COMPLETED",
    resource: { id: "CAP-1", custom_id: "inv-1", amount: { value: "125.00" } },
  });

  // 1. Valid signature (OAuth + verify-webhook-signature returning SUCCESS)
  let capturedWebhookId = "";
  const validFetch: typeof fetch = async (input, init) => {
    const url = String(input);
    if (url.endsWith("/v1/oauth2/token")) {
      return new Response(JSON.stringify({ access_token: "pp-token-123" }), { status: 200 });
    }
    if (url.endsWith("/v1/notifications/verify-webhook-signature")) {
      const sent = JSON.parse(String(init?.body ?? "{}")) as { webhook_id?: string };
      capturedWebhookId = sent.webhook_id ?? "";
      return new Response(JSON.stringify({ verification_status: "SUCCESS" }), { status: 200 });
    }
    return new Response("not found", { status: 404 });
  };

  const ok = await verifyPayPalWebhookSignature({
    rawBody,
    headers: makePayPalHeaders(),
    webhookIdOverride: "WH-ID-999",
    clientIdOverride: "cid",
    clientSecretOverride: "csec",
    apiBaseUrlOverride: "https://api-m.sandbox.paypal.com",
    modeOverride: "sandbox",
    fetchImpl: validFetch,
  });
  assert.equal(ok.valid, true);
  assert.equal(capturedWebhookId, "WH-ID-999");

  // 2. Invalid signature (PayPal returns FAILURE)
  const failFetch: typeof fetch = async (input) => {
    const url = String(input);
    if (url.endsWith("/v1/oauth2/token")) {
      return new Response(JSON.stringify({ access_token: "pp-token-123" }), { status: 200 });
    }
    return new Response(JSON.stringify({ verification_status: "FAILURE" }), { status: 200 });
  };
  const invalid = await verifyPayPalWebhookSignature({
    rawBody,
    headers: makePayPalHeaders(),
    webhookIdOverride: "WH-ID-999",
    clientIdOverride: "cid",
    clientSecretOverride: "csec",
    apiBaseUrlOverride: "https://api-m.sandbox.paypal.com",
    fetchImpl: failFetch,
  });
  assert.equal(invalid.valid, false);

  // 3. Missing required transmission headers
  const missingHeaders = await verifyPayPalWebhookSignature({
    rawBody,
    headers: new Headers(),
    webhookIdOverride: "WH-ID-999",
    clientIdOverride: "cid",
    clientSecretOverride: "csec",
    apiBaseUrlOverride: "https://api-m.sandbox.paypal.com",
    fetchImpl: validFetch,
  });
  assert.equal(missingHeaders.valid, false);

  // 4. Missing/empty configured webhook ID
  const missingWebhookId = await verifyPayPalWebhookSignature({
    rawBody,
    headers: makePayPalHeaders(),
    webhookIdOverride: "",
    clientIdOverride: "cid",
    clientSecretOverride: "csec",
    apiBaseUrlOverride: "https://api-m.sandbox.paypal.com",
    fetchImpl: validFetch,
  });
  assert.equal(missingWebhookId.valid, false);

  // 5. Provider HTTP 500 verification failure
  const httpErrorFetch: typeof fetch = async (input) => {
    if (String(input).endsWith("/v1/oauth2/token")) {
      return new Response(JSON.stringify({ access_token: "pp-token-123" }), { status: 200 });
    }
    return new Response("Internal Error", { status: 500 });
  };
  const providerErr = await verifyPayPalWebhookSignature({
    rawBody,
    headers: makePayPalHeaders(),
    webhookIdOverride: "WH-ID-999",
    clientIdOverride: "cid",
    clientSecretOverride: "csec",
    apiBaseUrlOverride: "https://api-m.sandbox.paypal.com",
    fetchImpl: httpErrorFetch,
  });
  assert.equal(providerErr.valid, false);
});

test("Monthly recurring billing respects agreedPricingSnapshot, discounts, inactive schedules, and deterministic idempotency", () => {
  const activeSchedule: BillingScheduleDocument = {
    id: "sched-piano-1",
    studentId: "stu-1",
    responsiblePayerUid: "parent-1",
    tuitionPlanId: "plan-1",
    programId: "piano",
    monthlyAmountCents: 15000, // Newer plan rate
    currency: "USD",
    billingStartDate: "2026-09-01",
    billingDayOfMonth: 1,
    nextBillingDate: "2026-09-01",
    gracePeriodDays: 5,
    status: "active",
    createdAt: "",
    updatedAt: "",
  };

  const accountWithHistoricalSnapshot: BillingAccountDocument = {
    id: "stu-1",
    studentId: "stu-1",
    responsiblePayerUid: "parent-1",
    responsiblePayerType: "parent_guardian",
    authorizedParentUids: ["parent-1"],
    activeTuitionPlanId: "plan-1",
    agreedPricingSnapshot: {
      planName: "Legacy Piano Plan",
      enrollmentFeeCents: 5000,
      monthlyTuitionCents: 12500, // Historical locked price
      currency: "USD",
      capturedAt: "2026-08-15T00:00:00Z",
    },
    currency: "USD",
    totalInvoicedCents: 0,
    totalPaidCents: 0,
    totalRefundedCents: 0,
    outstandingBalanceCents: 0,
    creditBalanceCents: 0,
    nextDueDate: null,
    status: "active",
    updatedAt: "",
  };

  const discounts: StudentDiscountAssignmentDocument[] = [
    {
      id: "disc-1",
      studentId: "stu-1",
      sourceType: "scholarship",
      sourceId: "sch-1",
      name: "Merit 20%",
      type: "percentage",
      value: 20,
      startDate: "2026-09-01",
      endDate: "2026-12-31",
      status: "active",
      approvedByUid: "dir-1",
      createdAt: "",
    },
  ];

  // Historical snapshot (12500) + 20% scholarship = 10000 cents
  const plan1 = planMonthlyInvoiceForSchedule({
    schedule: activeSchedule,
    billingPeriod: "2026-09",
    billingAccount: accountWithHistoricalSnapshot,
    activeDiscounts: discounts,
    taxRateBasisPoints: 0,
    defaultDueDays: 10,
  });
  assert.equal(plan1.eligible, true);
  assert.equal(plan1.unitAmountCents, 12500);
  assert.equal(plan1.discountTotalCents, 2500);
  assert.equal(plan1.totalCents, 10000);

  // Concurrent / duplicate execution produces identical deterministic invoice ID
  const plan2 = planMonthlyInvoiceForSchedule({
    schedule: activeSchedule,
    billingPeriod: "2026-09",
    billingAccount: accountWithHistoricalSnapshot,
    activeDiscounts: discounts,
    taxRateBasisPoints: 0,
    defaultDueDays: 10,
  });
  assert.equal(plan1.deterministicInvoiceId, plan2.deterministicInvoiceId);

  // Cancelled or paused schedules are skipped
  const cancelledPlan = planMonthlyInvoiceForSchedule({
    schedule: { ...activeSchedule, status: "cancelled" },
    billingPeriod: "2026-09",
    billingAccount: accountWithHistoricalSnapshot,
    activeDiscounts: discounts,
    taxRateBasisPoints: 0,
    defaultDueDays: 10,
  });
  assert.equal(cancelledPlan.eligible, false);
  assert.equal(cancelledPlan.skipReason, "inactive_schedule");

  // Year rollover for next billing date
  assert.equal(computeNextMonthlyBillingDate("2026-12", 5), "2027-01-05");

  // Constant-time cron bearer authentication
  assert.equal(verifyBearerCronSecret("Bearer super-secret-cron-token", "super-secret-cron-token"), true);
  assert.equal(verifyBearerCronSecret("Bearer wrong-token", "super-secret-cron-token"), false);
  assert.equal(verifyBearerCronSecret(null, "super-secret-cron-token"), false);
});

test("Provider-aware Stripe and PayPal refund adapters map succeeded, pending, and failed outcomes accurately", async () => {
  // Stripe succeeded refund
  let stripeIdempotencyHeader = "";
  const stripeOk = await executeStripeRefund({
    paymentIntentId: "pi_test_123",
    amountCents: 5000,
    reason: "Partial refund",
    idempotencyKey: "ref-key-1",
    secretKeyOverride: "sk_test_123",
    modeOverride: "sandbox",
    fetchImpl: async (_url, init) => {
      const h = init?.headers as Record<string, string>;
      stripeIdempotencyHeader = h["Idempotency-Key"] ?? "";
      return new Response(JSON.stringify({ id: "re_123", status: "succeeded" }), { status: 200 });
    },
  });
  assert.equal(stripeOk.status, "confirmed");
  assert.equal(stripeOk.providerConfirmed, true);
  assert.equal(stripeIdempotencyHeader, "ref-key-1");

  // Stripe pending refund must NOT mark providerConfirmed=true
  const stripePending = await executeStripeRefund({
    paymentIntentId: "pi_test_123",
    amountCents: 5000,
    reason: "Async bank refund",
    idempotencyKey: "ref-key-2",
    secretKeyOverride: "sk_test_123",
    fetchImpl: async () =>
      new Response(JSON.stringify({ id: "re_pending", status: "pending" }), { status: 200 }),
  });
  assert.equal(stripePending.status, "pending");
  assert.equal(stripePending.providerConfirmed, false);

  // Stripe failure
  const stripeFail = await executeStripeRefund({
    paymentIntentId: "pi_test_123",
    amountCents: 5000,
    reason: "Fail test",
    idempotencyKey: "ref-key-3",
    secretKeyOverride: "sk_test_123",
    fetchImpl: async () =>
      new Response(JSON.stringify({ error: { message: "Charge already refunded" } }), { status: 400 }),
  });
  assert.equal(stripeFail.status, "failed");
  assert.equal(stripeFail.providerConfirmed, false);

  // PayPal COMPLETED refund with PayPal-Request-Id
  let paypalReqId = "";
  const ppOk = await executePayPalRefund({
    captureId: "CAP-001",
    amountCents: 12500,
    currency: "USD",
    reason: "Full refund",
    idempotencyKey: "pp-ref-1",
    clientIdOverride: "cid",
    clientSecretOverride: "csec",
    apiBaseUrlOverride: "https://api-m.sandbox.paypal.com",
    fetchImpl: async (input, init) => {
      if (String(input).endsWith("/v1/oauth2/token")) {
        return new Response(JSON.stringify({ access_token: "tok" }), { status: 200 });
      }
      const h = init?.headers as Record<string, string>;
      paypalReqId = h["PayPal-Request-Id"] ?? "";
      return new Response(JSON.stringify({ id: "PPR-1", status: "COMPLETED" }), { status: 201 });
    },
  });
  assert.equal(ppOk.status, "confirmed");
  assert.equal(ppOk.providerConfirmed, true);
  assert.equal(paypalReqId, "pp-ref-1");

  // PayPal PENDING refund
  const ppPending = await executePayPalRefund({
    captureId: "CAP-001",
    amountCents: 5000,
    currency: "USD",
    reason: "Pending check",
    idempotencyKey: "pp-ref-2",
    clientIdOverride: "cid",
    clientSecretOverride: "csec",
    apiBaseUrlOverride: "https://api-m.sandbox.paypal.com",
    fetchImpl: async (input) => {
      if (String(input).endsWith("/v1/oauth2/token")) {
        return new Response(JSON.stringify({ access_token: "tok" }), { status: 200 });
      }
      return new Response(JSON.stringify({ id: "PPR-2", status: "PENDING" }), { status: 201 });
    },
  });
  assert.equal(ppPending.status, "pending");
  assert.equal(ppPending.providerConfirmed, false);
});

test("Multiple partial payments, refunds, and Firestore rules maintain strict financial consistency", () => {
  // Partial payment 1: $40 on $100 invoice => $60 remaining
  const step1 = calculateInvoiceBalance({
    totalCents: 10000,
    confirmedPaidCents: 4000,
    refundedCents: 0,
    dueDate: "2026-09-10",
    currentStatus: "issued",
    todayIso: "2026-09-02",
  });
  assert.equal(step1.outstandingBalanceCents, 6000);
  assert.equal(step1.nextStatus, "partially_paid");

  // Partial payment 2: +$60 => $100 paid, $0 remaining, paid
  const step2 = calculateInvoiceBalance({
    totalCents: 10000,
    confirmedPaidCents: 10000,
    refundedCents: 0,
    dueDate: "2026-09-10",
    currentStatus: step1.nextStatus,
    todayIso: "2026-09-04",
  });
  assert.equal(step2.outstandingBalanceCents, 0);
  assert.equal(step2.nextStatus, "paid");

  // Excessive refund blocked
  assert.equal(
    validateRefundAmount({
      originalPaymentCents: 6000,
      alreadyRefundedCents: 2000,
      requestedRefundCents: 4001,
    }).valid,
    false
  );

  // Rules still protect billingRuns and all ledgers as server-only
  const rules = fs.readFileSync(path.join(process.cwd(), "firestore.rules"), "utf-8");
  assert.ok(rules.includes("match /billingRuns/{runId}"));
  assert.ok(rules.includes("allow write: if false;"));
});
