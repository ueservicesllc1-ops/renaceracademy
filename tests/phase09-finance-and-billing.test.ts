import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import {
  createInvoiceSchema,
  createRefundSchema,
  createTuitionPlanSchema,
  createZelleSubmissionSchema,
  verifyZelleSubmissionSchema,
} from "../src/lib/db/finance-models";
import {
  buildRecurringInvoiceIdempotencyKey,
  calculateDiscountAmountCents,
  calculateInvoiceBalance,
  calculateInvoiceTotals,
  validateRefundAmount,
} from "../src/lib/finance/billing-engine";
import {
  hasRequiredPayPalWebhookHeaders,
  verifyStripeWebhookSignature,
} from "../src/lib/finance/providers";
import { hasPermission } from "../src/lib/auth/permissions";
import { AUDIT_ACTIONS } from "../src/lib/db/models";

test("Tuition plan, invoice, Zelle submission, and refund schemas validate cleanly", () => {
  assert.equal(
    createTuitionPlanSchema.safeParse({
      code: "PIA-INP-2026",
      name: "Piano Individual In-Person",
      programId: "piano",
      modality: "in_person",
      currency: "USD",
      enrollmentFeeCents: 5000,
      monthlyTuitionCents: 12500,
      effectiveDate: "2026-09-01",
    }).success,
    true
  );

  assert.equal(
    createInvoiceSchema.safeParse({
      studentId: "stu-1",
      billingPeriod: "2026-09",
      dueDate: "2026-09-10",
      lineItems: [
        {
          description: "Monthly Piano Tuition",
          category: "monthly_tuition",
          quantity: 1,
          unitAmountCents: 12500,
        },
      ],
    }).success,
    true
  );

  assert.equal(
    createZelleSubmissionSchema.safeParse({
      invoiceId: "inv-1",
      reportedAmountCents: 12500,
      zelleReference: "ZEL-12345",
      senderName: "Maria Gonzalez",
      paymentDate: "2026-09-05",
    }).success,
    true
  );

  assert.equal(
    verifyZelleSubmissionSchema.safeParse({
      submissionId: "sub-1",
      decision: "approved",
      verificationNotes: "Verified in Chase business statement.",
    }).success,
    true
  );

  assert.equal(
    createRefundSchema.safeParse({
      paymentId: "pay-1",
      amountCents: 5000,
      reason: "Overpayment adjustment",
    }).success,
    true
  );
});

test("Invoice totals, discounts, zero default tax, partial payments, and recurring idempotency work accurately", () => {
  const discount = calculateDiscountAmountCents(12500, [
    { type: "percentage", value: 20 },
    { type: "fixed_amount", value: 500 },
  ]);
  // 20% of 12500 = 2500 + 500 = 3000 cents
  assert.equal(discount, 3000);

  const totals = calculateInvoiceTotals({
    lineItems: [
      { description: "Monthly Tuition", category: "monthly_tuition", quantity: 1, unitAmountCents: 12500 },
    ],
    discounts: [{ type: "percentage", value: 20 }],
  });
  assert.equal(totals.subtotalCents, 12500);
  assert.equal(totals.discountTotalCents, 2500);
  assert.equal(totals.taxTotalCents, 0); // Never auto-apply sales tax
  assert.equal(totals.totalCents, 10000);

  // Partial payment leaves outstanding balance and sets partially_paid
  const partial = calculateInvoiceBalance({
    totalCents: 10000,
    confirmedPaidCents: 4000,
    refundedCents: 0,
    dueDate: "2026-09-10",
    currentStatus: "issued",
    todayIso: "2026-09-05",
  });
  assert.equal(partial.outstandingBalanceCents, 6000);
  assert.equal(partial.nextStatus, "partially_paid");

  // Full payment settles invoice
  const paid = calculateInvoiceBalance({
    totalCents: 10000,
    confirmedPaidCents: 10000,
    refundedCents: 0,
    dueDate: "2026-09-10",
    currentStatus: "partially_paid",
    todayIso: "2026-09-06",
  });
  assert.equal(paid.outstandingBalanceCents, 0);
  assert.equal(paid.nextStatus, "paid");

  // Deterministic recurring idempotency key prevents duplicate monthly invoices
  const k1 = buildRecurringInvoiceIdempotencyKey("sched-1", "2026-09");
  const k2 = buildRecurringInvoiceIdempotencyKey("sched-1", "2026-09");
  assert.equal(k1, k2);
});

test("Stripe HMAC-SHA256 webhook signature verification and PayPal header validation enforce authenticity", () => {
  const secret = "whsec_test_secret_12345";
  const payload = JSON.stringify({ id: "evt_123", type: "checkout.session.completed" });
  const now = 1770000000;
  const sig = crypto
    .createHmac("sha256", secret)
    .update(`${now}.${payload}`, "utf8")
    .digest("hex");

  const valid = verifyStripeWebhookSignature({
    payload,
    signatureHeader: `t=${now},v1=${sig}`,
    webhookSecret: secret,
    nowUnixSeconds: now + 10,
  });
  assert.equal(valid.valid, true);

  const tampered = verifyStripeWebhookSignature({
    payload: payload + " ",
    signatureHeader: `t=${now},v1=${sig}`,
    webhookSecret: secret,
    nowUnixSeconds: now + 10,
  });
  assert.equal(tampered.valid, false);

  const expired = verifyStripeWebhookSignature({
    payload,
    signatureHeader: `t=${now},v1=${sig}`,
    webhookSecret: secret,
    nowUnixSeconds: now + 600,
  });
  assert.equal(expired.valid, false);

  const missingHeaders = new Headers();
  assert.equal(hasRequiredPayPalWebhookHeaders(missingHeaders), false);

  const completeHeaders = new Headers({
    "paypal-transmission-id": "tx-1",
    "paypal-transmission-time": "2026-09-01T00:00:00Z",
    "paypal-transmission-sig": "sig",
    "paypal-cert-url": "https://api.sandbox.paypal.com/cert",
    "paypal-auth-algo": "SHA256withRSA",
  });
  assert.equal(hasRequiredPayPalWebhookHeaders(completeHeaders), true);
});

test("Refund validation prevents over-refunding original transactions", () => {
  const ok = validateRefundAmount({
    originalPaymentCents: 12500,
    alreadyRefundedCents: 2500,
    requestedRefundCents: 10000,
  });
  assert.equal(ok.valid, true);

  const over = validateRefundAmount({
    originalPaymentCents: 12500,
    alreadyRefundedCents: 2500,
    requestedRefundCents: 10001,
  });
  assert.equal(over.valid, false);
});

test("Phase 09 RBAC permissions, audit actions, and server-only financial Firestore rules are enforced", () => {
  assert.equal(hasPermission("general_director", "payments:refund"), true);
  assert.equal(hasPermission("admin_staff", "payments:verify"), true);
  assert.equal(hasPermission("admin_staff", "payments:refund"), false);
  assert.equal(hasPermission("admin_staff", "finance_settings:manage"), false);
  assert.equal(hasPermission("student", "invoices:read"), true);
  assert.equal(hasPermission("student", "payments:verify"), false);
  assert.equal(hasPermission("parent", "invoices:read"), true);
  assert.equal(hasPermission("parent", "invoices:write"), false);

  assert.ok(AUDIT_ACTIONS.includes("invoice.issued"));
  assert.ok(AUDIT_ACTIONS.includes("payment.confirmed"));
  assert.ok(AUDIT_ACTIONS.includes("zelle.submitted"));
  assert.ok(AUDIT_ACTIONS.includes("zelle.verified"));
  assert.ok(AUDIT_ACTIONS.includes("refund.recorded"));

  const rules = fs.readFileSync(path.join(process.cwd(), "firestore.rules"), "utf-8");
  assert.ok(rules.includes("match /tuitionPlans/{planId}"));
  assert.ok(rules.includes("match /billingAccounts/{studentId}"));
  assert.ok(rules.includes("match /paymentSubmissions/{subId}"));
  assert.ok(rules.includes("match /refunds/{refundId}"));
  assert.ok(rules.includes("match /financialSettings/{docId}"));
});
