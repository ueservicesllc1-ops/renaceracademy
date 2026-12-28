import { z } from "zod";
import {
  MODALITIES,
  OFFICIAL_ACADEMIC_LEVEL_IDS,
  type AcademicLevelId,
  type Modality,
} from "./models";

export const INVOICE_STATUSES = [
  "draft",
  "issued",
  "partially_paid",
  "paid",
  "overdue",
  "void",
  "refunded",
] as const;
export type InvoiceStatus = (typeof INVOICE_STATUSES)[number];

export const PAYMENT_METHODS = [
  "stripe",
  "paypal",
  "zelle",
  "cash",
  "bank_transfer",
] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_RECORD_STATUSES = [
  "initiated",
  "pending",
  "confirmed",
  "failed",
  "cancelled",
  "refunded",
  "disputed",
] as const;
export type PaymentRecordStatus = (typeof PAYMENT_RECORD_STATUSES)[number];

export const BILLING_FREQUENCIES = [
  "monthly",
  "quarterly",
  "annual",
  "one_time",
] as const;
export type BillingFrequency = (typeof BILLING_FREQUENCIES)[number];

export const DISCOUNT_TYPES = ["percentage", "fixed_amount"] as const;
export type DiscountType = (typeof DISCOUNT_TYPES)[number];

export const DISCOUNT_CATEGORIES = [
  "enrollment",
  "monthly_tuition",
  "promotional",
  "family",
  "scholarship",
  "administrative",
] as const;
export type DiscountCategory = (typeof DISCOUNT_CATEGORIES)[number];

export const CHARGE_CATEGORIES = [
  "enrollment_fee",
  "monthly_tuition",
  "additional_service",
  "other",
] as const;
export type ChargeCategory = (typeof CHARGE_CATEGORIES)[number];

export const REFUND_STATUSES = [
  "requested",
  "pending",
  "confirmed",
  "failed",
  "cancelled",
] as const;
export type RefundStatus = (typeof REFUND_STATUSES)[number];

// -----------------------------------------------------------------------------
// Phase 09 Firestore Document Interfaces (All amounts in integer cents)
// -----------------------------------------------------------------------------

export interface TuitionPlanDocument {
  id: string;
  code: string;
  name: string;
  description: string;
  programId: string;
  academicLevelId: AcademicLevelId | null;
  modality: Modality;
  currency: string; // e.g., "USD"
  enrollmentFeeCents: number;
  monthlyTuitionCents: number;
  oneTimeChargeCents: number;
  billingFrequency: BillingFrequency;
  effectiveDate: string; // YYYY-MM-DD
  expirationDate: string | null;
  status: "active" | "inactive";
  createdByUid: string;
  createdAt: string;
  updatedAt: string;
}

export interface BillingAccountDocument {
  id: string; // Same as studentId
  studentId: string;
  responsiblePayerUid: string; // Student UID or Parent/Guardian UID
  responsiblePayerType: "student" | "parent_guardian" | "sponsor";
  authorizedParentUids: string[];
  activeTuitionPlanId: string | null;
  agreedPricingSnapshot: {
    planName: string;
    enrollmentFeeCents: number;
    monthlyTuitionCents: number;
    currency: string;
    capturedAt: string;
  } | null;
  currency: string;
  totalInvoicedCents: number;
  totalPaidCents: number;
  totalRefundedCents: number;
  outstandingBalanceCents: number;
  creditBalanceCents: number;
  nextDueDate: string | null;
  status: "active" | "delinquent" | "paused" | "closed";
  updatedAt: string;
}

export interface InvoiceLineItem {
  id: string;
  description: string;
  category: ChargeCategory;
  quantity: number;
  unitAmountCents: number;
  lineTotalCents: number;
}

export interface InvoiceDocument {
  id: string;
  invoiceNumber: string;
  idempotencyKey: string | null; // Prevents duplicate recurring invoices
  studentId: string;
  responsiblePayerUid: string;
  programId: string | null;
  billingScheduleId: string | null;
  billingPeriod: string; // e.g., "2026-09" or "2026-ENROLLMENT"
  currency: string;
  lineItems: InvoiceLineItem[];
  appliedDiscountIds: string[];
  subtotalCents: number;
  discountTotalCents: number;
  taxRateBasisPoints: number; // 0 unless explicitly configured
  taxTotalCents: number;
  totalCents: number;
  amountPaidCents: number;
  amountRefundedCents: number;
  outstandingBalanceCents: number;
  issueDate: string; // YYYY-MM-DD
  dueDate: string; // YYYY-MM-DD
  status: InvoiceStatus;
  notes: string;
  createdByUid: string;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentDocument {
  id: string;
  transactionNumber: string;
  studentId: string;
  responsiblePayerUid: string;
  invoiceId: string;
  amountCents: number;
  refundedAmountCents: number;
  currency: string;
  paymentMethod: PaymentMethod;
  providerReference: string | null; // Stripe PaymentIntent / PayPal Capture / Zelle ref
  providerMode: "sandbox" | "live" | "manual";
  status: PaymentRecordStatus;
  verificationStatus: "verified" | "pending" | "rejected";
  paymentDate: string;
  confirmedAt: string | null;
  recordedByUid: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentSubmissionDocument {
  id: string;
  invoiceId: string;
  studentId: string;
  submittedByUid: string;
  paymentMethod: "zelle";
  reportedAmountCents: number;
  currency: string;
  zelleReference: string;
  senderName: string;
  paymentDate: string;
  proofStorageKey: string | null;
  proofFileName: string | null;
  status: "pending" | "approved" | "rejected";
  verificationNotes: string;
  verifiedByUid: string | null;
  verifiedAt: string | null;
  linkedPaymentId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentEventDocument {
  id: string; // Deterministic `${provider}_${providerEventId}` for webhook idempotency
  provider: "stripe" | "paypal";
  providerEventId: string;
  eventType: string;
  processed: boolean;
  invoiceId: string | null;
  paymentId: string | null;
  createdAt: string;
}

export interface RefundDocument {
  id: string;
  idempotencyKey: string;
  paymentId: string;
  invoiceId: string;
  studentId: string;
  paymentMethod: PaymentMethod;
  amountCents: number;
  currency: string;
  reason: string;
  providerRefundReference: string | null;
  providerMode: "sandbox" | "live" | "manual";
  providerStatus: string | null;
  providerConfirmed: boolean;
  isManualRecord: boolean;
  status: RefundStatus;
  failureMessage: string | null;
  processedByUid: string;
  createdAt: string;
  updatedAt: string;
}

export interface BillingRunFailureItem {
  scheduleId: string;
  studentId: string;
  error: string;
}

export interface BillingRunDocument {
  id: string;
  billingPeriod: string;
  triggerSource: "vercel_cron" | "admin_manual" | "admin_retry";
  triggeredByUid: string;
  status: "completed" | "partial_failure" | "failed";
  totalActiveSchedules: number;
  generatedCount: number;
  skippedDuplicateCount: number;
  skippedInactiveCount: number;
  failedCount: number;
  generatedInvoiceIds: string[];
  failures: BillingRunFailureItem[];
  startedAt: string;
  completedAt: string;
}

export interface DiscountDocument {
  id: string;
  code: string;
  name: string;
  description: string;
  category: DiscountCategory;
  type: DiscountType;
  value: number; // Percentage (0-100) or cents if fixed_amount
  eligibilityRules: string;
  startDate: string;
  endDate: string | null;
  maxDurationMonths: number | null;
  approvalAuthority: string;
  status: "active" | "inactive";
  createdByUid: string;
  createdAt: string;
  updatedAt: string;
}

export interface ScholarshipDocument {
  id: string;
  code: string;
  name: string;
  description: string;
  type: DiscountType;
  value: number; // Percentage (0-100) or cents if fixed_amount
  eligibilityRules: string;
  startDate: string;
  endDate: string | null;
  maxDurationMonths: number | null;
  approvalAuthority: string;
  status: "active" | "inactive";
  createdByUid: string;
  createdAt: string;
  updatedAt: string;
}

export interface StudentDiscountAssignmentDocument {
  id: string;
  studentId: string;
  sourceType: "discount" | "scholarship";
  sourceId: string;
  name: string;
  type: DiscountType;
  value: number;
  startDate: string;
  endDate: string | null;
  status: "active" | "expired" | "revoked";
  approvedByUid: string;
  createdAt: string;
}

export interface BillingScheduleDocument {
  id: string;
  studentId: string;
  responsiblePayerUid: string;
  tuitionPlanId: string;
  programId: string;
  monthlyAmountCents: number;
  currency: string;
  billingStartDate: string;
  billingDayOfMonth: number;
  nextBillingDate: string;
  gracePeriodDays: number;
  status: "active" | "paused" | "cancelled";
  createdAt: string;
  updatedAt: string;
}

export interface FinancialSettingsDocument {
  id: string;
  currency: string;
  defaultBillingFrequency: BillingFrequency;
  invoicePrefix: string;
  defaultDueDays: number;
  gracePeriodDays: number;
  latePaymentPolicy: string;
  taxRateBasisPoints: number; // 0 by default — never auto-tax without explicit configuration
  enabledMethods: {
    stripe: boolean;
    paypal: boolean;
    zelle: boolean;
    cash: boolean;
    bank_transfer: boolean;
  };
  zelleInstructions: {
    recipientName: string;
    recipientContact: string;
    memoGuidance: string;
  };
  receiptBrandingNotes: string;
  updatedAt: string;
  updatedByUid: string | null;
}

// -----------------------------------------------------------------------------
// Phase 09 Zod Validation Schemas
// -----------------------------------------------------------------------------

const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

export const createTuitionPlanSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2)
    .max(32)
    .regex(/^[A-Z0-9-]+$/, "Plan code must be uppercase alphanumeric with hyphens"),
  name: z.string().trim().min(3).max(160),
  description: z.string().trim().max(1500).optional().default(""),
  programId: z.string().trim().min(1),
  academicLevelId: z.enum(OFFICIAL_ACADEMIC_LEVEL_IDS).nullable().optional(),
  modality: z.enum(MODALITIES).default("in_person"),
  currency: z.string().trim().length(3).default("USD"),
  enrollmentFeeCents: z.number().int().min(0).max(5000000),
  monthlyTuitionCents: z.number().int().min(0).max(5000000),
  oneTimeChargeCents: z.number().int().min(0).max(5000000).default(0),
  billingFrequency: z.enum(BILLING_FREQUENCIES).default("monthly"),
  effectiveDate: z.string().regex(dateRegex, "Effective date must be YYYY-MM-DD"),
  expirationDate: z.string().regex(dateRegex).nullable().optional(),
  status: z.enum(["active", "inactive"]).default("active"),
});

export const createInvoiceSchema = z.object({
  studentId: z.string().trim().min(1),
  responsiblePayerUid: z.string().trim().min(1).optional(),
  programId: z.string().trim().nullable().optional(),
  billingScheduleId: z.string().trim().nullable().optional(),
  billingPeriod: z.string().trim().min(2).max(40),
  currency: z.string().trim().length(3).default("USD"),
  lineItems: z
    .array(
      z.object({
        description: z.string().trim().min(2).max(200),
        category: z.enum(CHARGE_CATEGORIES),
        quantity: z.number().int().positive().max(100).default(1),
        unitAmountCents: z.number().int().positive().max(5000000),
      })
    )
    .min(1, "Invoice must contain at least one line item"),
  appliedDiscountIds: z.array(z.string().trim().min(1)).default([]),
  dueDate: z.string().regex(dateRegex, "Due date must be YYYY-MM-DD"),
  status: z.enum(["draft", "issued"]).default("issued"),
  notes: z.string().trim().max(1000).optional().default(""),
});

export const createZelleSubmissionSchema = z.object({
  invoiceId: z.string().trim().min(1),
  reportedAmountCents: z.number().int().positive().max(5000000),
  zelleReference: z.string().trim().min(3, "Zelle confirmation/reference is required").max(120),
  senderName: z.string().trim().min(2, "Sender name is required").max(120),
  paymentDate: z.string().regex(dateRegex, "Payment date must be YYYY-MM-DD"),
  proofStorageKey: z.string().trim().max(400).nullable().optional(),
  proofFileName: z.string().trim().max(200).nullable().optional(),
});

export const verifyZelleSubmissionSchema = z.object({
  submissionId: z.string().trim().min(1),
  decision: z.enum(["approved", "rejected"]),
  verificationNotes: z.string().trim().min(3, "Verification note is required").max(1000),
});

export const createRefundSchema = z.object({
  paymentId: z.string().trim().min(1),
  amountCents: z.number().int().positive().max(5000000),
  reason: z.string().trim().min(5, "Refund reason is required").max(1000),
  idempotencyKey: z.string().trim().min(4).max(120).optional(),
  providerRefundReference: z.string().trim().max(120).nullable().optional(),
  providerConfirmed: z.boolean().optional().default(false),
});

export const createDiscountOrScholarshipSchema = z.object({
  entity: z.enum(["discount", "scholarship"]),
  code: z
    .string()
    .trim()
    .min(2)
    .max(32)
    .regex(/^[A-Z0-9-]+$/),
  name: z.string().trim().min(3).max(160),
  description: z.string().trim().max(1500).optional().default(""),
  category: z.enum(DISCOUNT_CATEGORIES).default("promotional"),
  type: z.enum(DISCOUNT_TYPES),
  value: z.number().positive(),
  eligibilityRules: z.string().trim().max(1000).optional().default(""),
  startDate: z.string().regex(dateRegex),
  endDate: z.string().regex(dateRegex).nullable().optional(),
  maxDurationMonths: z.number().int().positive().max(60).nullable().optional(),
  approvalAuthority: z.string().trim().max(120).optional().default("General Director"),
});

export const assignStudentDiscountSchema = z.object({
  studentId: z.string().trim().min(1),
  sourceType: z.enum(["discount", "scholarship"]),
  sourceId: z.string().trim().min(1),
  startDate: z.string().regex(dateRegex),
  endDate: z.string().regex(dateRegex).nullable().optional(),
});

export const updateFinancialSettingsSchema = z.object({
  currency: z.string().trim().length(3).default("USD"),
  defaultBillingFrequency: z.enum(BILLING_FREQUENCIES).default("monthly"),
  invoicePrefix: z.string().trim().min(2).max(12).default("RMA-INV"),
  defaultDueDays: z.number().int().min(1).max(90).default(10),
  gracePeriodDays: z.number().int().min(0).max(30).default(5),
  latePaymentPolicy: z.string().trim().max(1000).optional().default(""),
  taxRateBasisPoints: z.number().int().min(0).max(2500).default(0),
  enabledMethods: z.object({
    stripe: z.boolean(),
    paypal: z.boolean(),
    zelle: z.boolean(),
    cash: z.boolean(),
    bank_transfer: z.boolean(),
  }),
  zelleInstructions: z.object({
    recipientName: z.string().trim().max(120).default(""),
    recipientContact: z.string().trim().max(160).default(""),
    memoGuidance: z.string().trim().max(400).default(""),
  }),
  receiptBrandingNotes: z.string().trim().max(1000).optional().default(""),
});
