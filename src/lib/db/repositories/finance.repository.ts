import { getAdminDb } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { nowTimestamp, toIsoString } from "@/lib/firebase/timestamps";
import type { UserRole } from "@/lib/auth/roles";
import type { AcademicLevelId, Modality } from "@/lib/db/models";
import type {
  BillingAccountDocument,
  BillingFrequency,
  DiscountCategory,
  DiscountDocument,
  DiscountType,
  FinancialSettingsDocument,
  InvoiceDocument,
  InvoiceLineItem,
  InvoiceStatus,
  PaymentDocument,
  PaymentMethod,
  PaymentSubmissionDocument,
  RefundDocument,
  ScholarshipDocument,
  StudentDiscountAssignmentDocument,
  TuitionPlanDocument,
} from "@/lib/db/finance-models";
import {
  calculateInvoiceBalance,
  calculateInvoiceTotals,
  validateRefundAmount,
} from "@/lib/finance/billing-engine";
import {
  executePayPalRefund,
  executeStripeRefund,
} from "@/lib/finance/providers";
import { writeAuditLog } from "./audit-logs.repository";
import { createInAppNotification } from "./notifications.repository";

const FINANCE_SETTINGS_DOC_ID = "default";

export const DEFAULT_FINANCIAL_SETTINGS: FinancialSettingsDocument = {
  id: FINANCE_SETTINGS_DOC_ID,
  currency: "USD",
  defaultBillingFrequency: "monthly",
  invoicePrefix: "RMA-INV",
  defaultDueDays: 10,
  gracePeriodDays: 5,
  latePaymentPolicy: "",
  taxRateBasisPoints: 0,
  enabledMethods: {
    stripe: false,
    paypal: false,
    zelle: true,
    cash: true,
    bank_transfer: false,
  },
  zelleInstructions: {
    recipientName: "",
    recipientContact: "",
    memoGuidance: "Include Student Name and Invoice Number in the Zelle memo.",
  },
  receiptBrandingNotes: "RENACER MUSIC ACADEMY — Official Institutional Receipt",
  updatedAt: "",
  updatedByUid: null,
};

export async function getFinancialSettings(): Promise<FinancialSettingsDocument> {
  const db = getAdminDb();
  const snap = await db
    .collection(COLLECTIONS.financialSettings)
    .doc(FINANCE_SETTINGS_DOC_ID)
    .get();
  if (!snap.exists) return DEFAULT_FINANCIAL_SETTINGS;

  const d = snap.data() ?? {};
  const enabled = (d.enabledMethods ?? {}) as Record<string, unknown>;
  const zelle = (d.zelleInstructions ?? {}) as Record<string, unknown>;

  return {
    id: FINANCE_SETTINGS_DOC_ID,
    currency: String(d.currency ?? "USD"),
    defaultBillingFrequency:
      (d.defaultBillingFrequency as BillingFrequency) ?? "monthly",
    invoicePrefix: String(d.invoicePrefix ?? "RMA-INV"),
    defaultDueDays: Number(d.defaultDueDays ?? 10),
    gracePeriodDays: Number(d.gracePeriodDays ?? 5),
    latePaymentPolicy: String(d.latePaymentPolicy ?? ""),
    taxRateBasisPoints: Number(d.taxRateBasisPoints ?? 0),
    enabledMethods: {
      stripe: Boolean(enabled.stripe),
      paypal: Boolean(enabled.paypal),
      zelle: enabled.zelle !== false,
      cash: enabled.cash !== false,
      bank_transfer: Boolean(enabled.bank_transfer),
    },
    zelleInstructions: {
      recipientName: String(zelle.recipientName ?? ""),
      recipientContact: String(zelle.recipientContact ?? ""),
      memoGuidance: String(zelle.memoGuidance ?? ""),
    },
    receiptBrandingNotes: String(d.receiptBrandingNotes ?? ""),
    updatedAt: toIsoString(d.updatedAt) ?? "",
    updatedByUid: typeof d.updatedByUid === "string" ? d.updatedByUid : null,
  };
}

export async function updateFinancialSettings(params: {
  actorUid: string;
  actorRole: UserRole;
  settings: Omit<FinancialSettingsDocument, "id" | "updatedAt" | "updatedByUid">;
}): Promise<FinancialSettingsDocument> {
  const db = getAdminDb();
  await db
    .collection(COLLECTIONS.financialSettings)
    .doc(FINANCE_SETTINGS_DOC_ID)
    .set(
      {
        ...params.settings,
        updatedAt: nowTimestamp(),
        updatedByUid: params.actorUid,
      },
      { merge: true }
    );

  await writeAuditLog({
    action: "finance_settings.updated",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.financialSettings,
    targetId: FINANCE_SETTINGS_DOC_ID,
    summary: "Updated institutional financial settings",
    metadata: {
      currency: params.settings.currency,
      taxRateBasisPoints: params.settings.taxRateBasisPoints,
      enabledMethods: params.settings.enabledMethods,
    },
  });

  return getFinancialSettings();
}

function mapTuitionPlan(id: string, d: Record<string, unknown>): TuitionPlanDocument {
  return {
    id,
    code: String(d.code ?? id),
    name: String(d.name ?? ""),
    description: String(d.description ?? ""),
    programId: String(d.programId ?? ""),
    academicLevelId:
      typeof d.academicLevelId === "string"
        ? (d.academicLevelId as AcademicLevelId)
        : null,
    modality: (d.modality as Modality) ?? "in_person",
    currency: String(d.currency ?? "USD"),
    enrollmentFeeCents: Number(d.enrollmentFeeCents ?? 0),
    monthlyTuitionCents: Number(d.monthlyTuitionCents ?? 0),
    oneTimeChargeCents: Number(d.oneTimeChargeCents ?? 0),
    billingFrequency: (d.billingFrequency as BillingFrequency) ?? "monthly",
    effectiveDate: String(d.effectiveDate ?? ""),
    expirationDate:
      typeof d.expirationDate === "string" ? d.expirationDate : null,
    status: d.status === "inactive" ? "inactive" : "active",
    createdByUid: String(d.createdByUid ?? ""),
    createdAt: toIsoString(d.createdAt) ?? "",
    updatedAt: toIsoString(d.updatedAt) ?? "",
  };
}

export async function listTuitionPlans(filters?: {
  programId?: string;
  status?: "active" | "inactive";
}): Promise<TuitionPlanDocument[]> {
  const db = getAdminDb();
  const snap = await db.collection(COLLECTIONS.tuitionPlans).limit(150).get();
  let items = snap.docs.map((doc) => mapTuitionPlan(doc.id, doc.data()));
  if (filters?.programId)
    items = items.filter((p) => p.programId === filters.programId);
  if (filters?.status) items = items.filter((p) => p.status === filters.status);
  return items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function getTuitionPlanById(
  id: string
): Promise<TuitionPlanDocument | null> {
  const db = getAdminDb();
  const snap = await db.collection(COLLECTIONS.tuitionPlans).doc(id).get();
  if (!snap.exists) return null;
  return mapTuitionPlan(snap.id, snap.data() ?? {});
}

export async function createTuitionPlan(params: {
  actorUid: string;
  actorRole: UserRole;
  input: Omit<TuitionPlanDocument, "id" | "createdByUid" | "createdAt" | "updatedAt">;
}): Promise<TuitionPlanDocument> {
  const db = getAdminDb();
  const ref = db.collection(COLLECTIONS.tuitionPlans).doc();
  const now = nowTimestamp();
  await ref.set({
    ...params.input,
    createdByUid: params.actorUid,
    createdAt: now,
    updatedAt: now,
  });

  await writeAuditLog({
    action: "tuition_plan.created",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.tuitionPlans,
    targetId: ref.id,
    summary: `Created tuition plan "${params.input.name}" (${params.input.code})`,
    metadata: {
      programId: params.input.programId,
      monthlyTuitionCents: params.input.monthlyTuitionCents,
      enrollmentFeeCents: params.input.enrollmentFeeCents,
    },
  });

  return (await getTuitionPlanById(ref.id))!;
}

function mapInvoice(id: string, d: Record<string, unknown>): InvoiceDocument {
  return {
    id,
    invoiceNumber: String(d.invoiceNumber ?? id),
    idempotencyKey:
      typeof d.idempotencyKey === "string" ? d.idempotencyKey : null,
    studentId: String(d.studentId ?? ""),
    responsiblePayerUid: String(d.responsiblePayerUid ?? d.studentId ?? ""),
    programId: typeof d.programId === "string" ? d.programId : null,
    billingScheduleId:
      typeof d.billingScheduleId === "string" ? d.billingScheduleId : null,
    billingPeriod: String(d.billingPeriod ?? ""),
    currency: String(d.currency ?? "USD"),
    lineItems: Array.isArray(d.lineItems) ? (d.lineItems as InvoiceLineItem[]) : [],
    appliedDiscountIds: Array.isArray(d.appliedDiscountIds)
      ? d.appliedDiscountIds.map(String)
      : [],
    subtotalCents: Number(d.subtotalCents ?? 0),
    discountTotalCents: Number(d.discountTotalCents ?? 0),
    taxRateBasisPoints: Number(d.taxRateBasisPoints ?? 0),
    taxTotalCents: Number(d.taxTotalCents ?? 0),
    totalCents: Number(d.totalCents ?? 0),
    amountPaidCents: Number(d.amountPaidCents ?? 0),
    amountRefundedCents: Number(d.amountRefundedCents ?? 0),
    outstandingBalanceCents: Number(d.outstandingBalanceCents ?? 0),
    issueDate: String(d.issueDate ?? ""),
    dueDate: String(d.dueDate ?? ""),
    status: (d.status as InvoiceStatus) ?? "issued",
    notes: String(d.notes ?? ""),
    createdByUid: String(d.createdByUid ?? ""),
    createdAt: toIsoString(d.createdAt) ?? "",
    updatedAt: toIsoString(d.updatedAt) ?? "",
  };
}

export async function listInvoices(filters?: {
  studentId?: string;
  responsiblePayerUid?: string;
  status?: InvoiceStatus;
  programId?: string;
  limit?: number;
}): Promise<InvoiceDocument[]> {
  const db = getAdminDb();
  const snap = await db
    .collection(COLLECTIONS.invoices)
    .limit(filters?.limit ?? 250)
    .get();
  let items = snap.docs.map((doc) => mapInvoice(doc.id, doc.data()));
  if (filters?.studentId)
    items = items.filter((i) => i.studentId === filters.studentId);
  if (filters?.responsiblePayerUid)
    items = items.filter(
      (i) => i.responsiblePayerUid === filters.responsiblePayerUid
    );
  if (filters?.status) items = items.filter((i) => i.status === filters.status);
  if (filters?.programId)
    items = items.filter((i) => i.programId === filters.programId);

  return items.sort((a, b) => b.issueDate.localeCompare(a.issueDate));
}

export async function getInvoiceById(
  id: string
): Promise<InvoiceDocument | null> {
  const db = getAdminDb();
  const snap = await db.collection(COLLECTIONS.invoices).doc(id).get();
  if (!snap.exists) return null;
  return mapInvoice(snap.id, snap.data() ?? {});
}

export async function recalculateBillingAccount(
  studentId: string
): Promise<BillingAccountDocument> {
  const db = getAdminDb();
  const [invoices, accountSnap] = await Promise.all([
    listInvoices({ studentId, limit: 300 }),
    db.collection(COLLECTIONS.billingAccounts).doc(studentId).get(),
  ]);

  const activeInvoices = invoices.filter(
    (i) => i.status !== "void" && i.status !== "draft"
  );
  const totalInvoicedCents = activeInvoices.reduce((s, i) => s + i.totalCents, 0);
  const totalPaidCents = activeInvoices.reduce(
    (s, i) => s + i.amountPaidCents,
    0
  );
  const totalRefundedCents = activeInvoices.reduce(
    (s, i) => s + i.amountRefundedCents,
    0
  );
  const outstandingBalanceCents = activeInvoices.reduce(
    (s, i) => s + i.outstandingBalanceCents,
    0
  );

  const openDates = activeInvoices
    .filter((i) => i.outstandingBalanceCents > 0)
    .map((i) => i.dueDate)
    .sort();
  const nextDueDate = openDates[0] ?? null;
  const hasOverdue = activeInvoices.some((i) => i.status === "overdue");

  const existing = accountSnap.exists ? accountSnap.data() ?? {} : {};
  const payload = {
    studentId,
    responsiblePayerUid: String(existing.responsiblePayerUid ?? studentId),
    responsiblePayerType: existing.responsiblePayerType ?? "student",
    authorizedParentUids: Array.isArray(existing.authorizedParentUids)
      ? existing.authorizedParentUids
      : [],
    activeTuitionPlanId: existing.activeTuitionPlanId ?? null,
    agreedPricingSnapshot: existing.agreedPricingSnapshot ?? null,
    currency: String(existing.currency ?? "USD"),
    totalInvoicedCents,
    totalPaidCents,
    totalRefundedCents,
    outstandingBalanceCents,
    creditBalanceCents: Number(existing.creditBalanceCents ?? 0),
    nextDueDate,
    status: hasOverdue ? "delinquent" : existing.status ?? "active",
    updatedAt: nowTimestamp(),
  };

  await db
    .collection(COLLECTIONS.billingAccounts)
    .doc(studentId)
    .set(payload, { merge: true });

  return {
    id: studentId,
    ...payload,
    updatedAt: new Date().toISOString(),
  } as BillingAccountDocument;
}

export async function listBillingAccounts(): Promise<BillingAccountDocument[]> {
  const db = getAdminDb();
  const snap = await db.collection(COLLECTIONS.billingAccounts).limit(200).get();
  return snap.docs.map((doc) => {
    const d = doc.data();
    return {
      id: doc.id,
      studentId: String(d.studentId ?? doc.id),
      responsiblePayerUid: String(d.responsiblePayerUid ?? doc.id),
      responsiblePayerType:
        (d.responsiblePayerType as BillingAccountDocument["responsiblePayerType"]) ??
        "student",
      authorizedParentUids: Array.isArray(d.authorizedParentUids)
        ? d.authorizedParentUids.map(String)
        : [],
      activeTuitionPlanId:
        typeof d.activeTuitionPlanId === "string" ? d.activeTuitionPlanId : null,
      agreedPricingSnapshot:
        (d.agreedPricingSnapshot as BillingAccountDocument["agreedPricingSnapshot"]) ??
        null,
      currency: String(d.currency ?? "USD"),
      totalInvoicedCents: Number(d.totalInvoicedCents ?? 0),
      totalPaidCents: Number(d.totalPaidCents ?? 0),
      totalRefundedCents: Number(d.totalRefundedCents ?? 0),
      outstandingBalanceCents: Number(d.outstandingBalanceCents ?? 0),
      creditBalanceCents: Number(d.creditBalanceCents ?? 0),
      nextDueDate: typeof d.nextDueDate === "string" ? d.nextDueDate : null,
      status: (d.status as BillingAccountDocument["status"]) ?? "active",
      updatedAt: toIsoString(d.updatedAt) ?? "",
    };
  });
}

export async function createInvoice(params: {
  actorUid: string;
  actorRole: UserRole;
  studentId: string;
  responsiblePayerUid?: string;
  programId: string | null;
  billingScheduleId: string | null;
  billingPeriod: string;
  idempotencyKey?: string | null;
  currency?: string;
  lineItems: Array<Omit<InvoiceLineItem, "id" | "lineTotalCents">>;
  appliedDiscountIds: string[];
  dueDate: string;
  status: "draft" | "issued";
  notes: string;
}): Promise<InvoiceDocument> {
  const db = getAdminDb();

  // Duplicate invoice prevention via idempotencyKey
  if (params.idempotencyKey) {
    const dup = await db
      .collection(COLLECTIONS.invoices)
      .where("idempotencyKey", "==", params.idempotencyKey)
      .limit(1)
      .get();
    if (!dup.empty) {
      return mapInvoice(dup.docs[0].id, dup.docs[0].data());
    }
  }

  const [settings, studentDiscounts] = await Promise.all([
    getFinancialSettings(),
    listStudentDiscountAssignments({
      studentId: params.studentId,
      activeOnly: true,
    }),
  ]);

  const appliedDiscounts = studentDiscounts.filter(
    (d) =>
      params.appliedDiscountIds.includes(d.id) ||
      params.appliedDiscountIds.includes(d.sourceId)
  );

  const totals = calculateInvoiceTotals({
    lineItems: params.lineItems,
    discounts: appliedDiscounts.map((d) => ({ type: d.type, value: d.value })),
    taxRateBasisPoints: settings.taxRateBasisPoints,
  });

  const ref = db.collection(COLLECTIONS.invoices).doc();
  const invoiceNumber = `${settings.invoicePrefix}-${new Date().getFullYear()}-${ref.id
    .slice(0, 6)
    .toUpperCase()}`;
  const issueDate = new Date().toISOString().slice(0, 10);
  const now = nowTimestamp();

  await ref.set({
    invoiceNumber,
    idempotencyKey: params.idempotencyKey ?? null,
    studentId: params.studentId,
    responsiblePayerUid: params.responsiblePayerUid ?? params.studentId,
    programId: params.programId,
    billingScheduleId: params.billingScheduleId,
    billingPeriod: params.billingPeriod,
    currency: params.currency ?? settings.currency,
    lineItems: totals.lineItems,
    appliedDiscountIds: appliedDiscounts.map((d) => d.id),
    subtotalCents: totals.subtotalCents,
    discountTotalCents: totals.discountTotalCents,
    taxRateBasisPoints: settings.taxRateBasisPoints,
    taxTotalCents: totals.taxTotalCents,
    totalCents: totals.totalCents,
    amountPaidCents: 0,
    amountRefundedCents: 0,
    outstandingBalanceCents: totals.totalCents,
    issueDate,
    dueDate: params.dueDate,
    status: params.status,
    notes: params.notes,
    createdByUid: params.actorUid,
    createdAt: now,
    updatedAt: now,
  });

  await recalculateBillingAccount(params.studentId);

  await writeAuditLog({
    action: params.status === "issued" ? "invoice.issued" : "invoice.created",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.invoices,
    targetId: ref.id,
    summary: `Created invoice ${invoiceNumber} for student ${params.studentId}`,
    metadata: {
      invoiceNumber,
      totalCents: totals.totalCents,
      status: params.status,
    },
  });

  if (params.status === "issued") {
    await createInAppNotification({
      recipientUid: params.responsiblePayerUid ?? params.studentId,
      type: "invoice.issued",
      title: "New Invoice Issued",
      message: `Invoice ${invoiceNumber} is due on ${params.dueDate}.`,
      relatedEntityType: "invoice",
      relatedEntityId: ref.id,
    }).catch(() => undefined);
  }

  return (await getInvoiceById(ref.id))!;
}

function mapPayment(id: string, d: Record<string, unknown>): PaymentDocument {
  return {
    id,
    transactionNumber: String(d.transactionNumber ?? id),
    studentId: String(d.studentId ?? ""),
    responsiblePayerUid: String(d.responsiblePayerUid ?? d.studentId ?? ""),
    invoiceId: String(d.invoiceId ?? ""),
    amountCents: Number(d.amountCents ?? 0),
    refundedAmountCents: Number(d.refundedAmountCents ?? 0),
    currency: String(d.currency ?? "USD"),
    paymentMethod: (d.paymentMethod as PaymentMethod) ?? "zelle",
    providerReference:
      typeof d.providerReference === "string" ? d.providerReference : null,
    providerMode:
      d.providerMode === "live" || d.providerMode === "sandbox"
        ? d.providerMode
        : "manual",
    status: (d.status as PaymentDocument["status"]) ?? "confirmed",
    verificationStatus:
      (d.verificationStatus as PaymentDocument["verificationStatus"]) ?? "verified",
    paymentDate: String(d.paymentDate ?? ""),
    confirmedAt: toIsoString(d.confirmedAt),
    recordedByUid: String(d.recordedByUid ?? ""),
    notes: String(d.notes ?? ""),
    createdAt: toIsoString(d.createdAt) ?? "",
    updatedAt: toIsoString(d.updatedAt) ?? "",
  };
}

export async function listPayments(filters?: {
  studentId?: string;
  invoiceId?: string;
  paymentMethod?: PaymentMethod;
  status?: PaymentDocument["status"];
  limit?: number;
}): Promise<PaymentDocument[]> {
  const db = getAdminDb();
  const snap = await db
    .collection(COLLECTIONS.payments)
    .limit(filters?.limit ?? 250)
    .get();
  let items = snap.docs.map((doc) => mapPayment(doc.id, doc.data()));
  if (filters?.studentId)
    items = items.filter((p) => p.studentId === filters.studentId);
  if (filters?.invoiceId)
    items = items.filter((p) => p.invoiceId === filters.invoiceId);
  if (filters?.paymentMethod)
    items = items.filter((p) => p.paymentMethod === filters.paymentMethod);
  if (filters?.status) items = items.filter((p) => p.status === filters.status);
  return items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getPaymentById(
  id: string
): Promise<PaymentDocument | null> {
  const db = getAdminDb();
  const snap = await db.collection(COLLECTIONS.payments).doc(id).get();
  if (!snap.exists) return null;
  return mapPayment(snap.id, snap.data() ?? {});
}

/**
 * Atomically records a confirmed payment against an invoice and recalculates balances.
 */
export async function recordConfirmedPayment(params: {
  invoiceId: string;
  amountCents: number;
  paymentMethod: PaymentMethod;
  providerReference: string | null;
  providerMode: "sandbox" | "live" | "manual";
  paymentDate?: string;
  recordedByUid: string;
  actorRole: UserRole | "system";
  notes: string;
}): Promise<PaymentDocument> {
  const db = getAdminDb();
  const invoiceRef = db.collection(COLLECTIONS.invoices).doc(params.invoiceId);
  const paymentRef = db.collection(COLLECTIONS.payments).doc();
  const txNumber = `RMA-TX-${new Date().getFullYear()}-${paymentRef.id
    .slice(0, 6)
    .toUpperCase()}`;
  const now = nowTimestamp();

  const { studentId, responsiblePayerUid, invoiceNumber } = await db.runTransaction(
    async (tx) => {
      const invSnap = await tx.get(invoiceRef);
      if (!invSnap.exists) throw new Error("Invoice not found");
      const inv = mapInvoice(invSnap.id, invSnap.data() ?? {});

      if (inv.status === "void") {
        throw new Error("Cannot record payment against a voided invoice");
      }

      const newPaid = inv.amountPaidCents + params.amountCents;
      const balance = calculateInvoiceBalance({
        totalCents: inv.totalCents,
        confirmedPaidCents: newPaid,
        refundedCents: inv.amountRefundedCents,
        dueDate: inv.dueDate,
        currentStatus: inv.status,
      });

      tx.set(paymentRef, {
        transactionNumber: txNumber,
        studentId: inv.studentId,
        responsiblePayerUid: inv.responsiblePayerUid,
        invoiceId: inv.id,
        amountCents: params.amountCents,
        refundedAmountCents: 0,
        currency: inv.currency,
        paymentMethod: params.paymentMethod,
        providerReference: params.providerReference,
        providerMode: params.providerMode,
        status: "confirmed",
        verificationStatus: "verified",
        paymentDate: params.paymentDate ?? new Date().toISOString().slice(0, 10),
        confirmedAt: now,
        recordedByUid: params.recordedByUid,
        notes: params.notes,
        createdAt: now,
        updatedAt: now,
      });

      tx.update(invoiceRef, {
        amountPaidCents: newPaid,
        outstandingBalanceCents: balance.outstandingBalanceCents,
        status: balance.nextStatus,
        updatedAt: now,
      });

      return {
        studentId: inv.studentId,
        responsiblePayerUid: inv.responsiblePayerUid,
        invoiceNumber: inv.invoiceNumber,
      };
    }
  );

  await recalculateBillingAccount(studentId);

  await writeAuditLog({
    action: "payment.confirmed",
    actorUid: params.recordedByUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.payments,
    targetId: paymentRef.id,
    summary: `Confirmed ${params.paymentMethod} payment ${txNumber} on ${invoiceNumber}`,
    metadata: {
      invoiceId: params.invoiceId,
      amountCents: params.amountCents,
      paymentMethod: params.paymentMethod,
    },
  });

  await createInAppNotification({
    recipientUid: responsiblePayerUid,
    type: "payment.received",
    title: "Payment Confirmed",
    message: `Payment ${txNumber} for invoice ${invoiceNumber} has been confirmed.`,
    relatedEntityType: "payment",
    relatedEntityId: paymentRef.id,
  }).catch(() => undefined);

  return (await getPaymentById(paymentRef.id))!;
}

/**
 * Transactional, idempotent webhook event processor for Stripe and PayPal.
 * Checks `paymentEvents/{provider}_{eventId}`, creates the immutable payment,
 * and updates the invoice balance inside ONE atomic Firestore transaction so
 * concurrent duplicate webhooks can never double-count collections.
 */
export async function processProviderWebhookPayment(params: {
  provider: "stripe" | "paypal";
  providerEventId: string;
  eventType: string;
  invoiceId: string;
  amountCents: number;
  providerReference: string;
  providerMode: "sandbox" | "live";
}): Promise<{ duplicate: boolean; paymentId: string | null }> {
  const db = getAdminDb();
  const eventDocId = `${params.provider}_${params.providerEventId}`;
  const eventRef = db.collection(COLLECTIONS.paymentEvents).doc(eventDocId);
  const invoiceRef = db.collection(COLLECTIONS.invoices).doc(params.invoiceId);
  const paymentRef = db.collection(COLLECTIONS.payments).doc();
  const txNumber = `RMA-TX-${new Date().getFullYear()}-${paymentRef.id
    .slice(0, 6)
    .toUpperCase()}`;
  const now = nowTimestamp();

  const txOutcome = await db.runTransaction(async (tx) => {
    const existingEvent = await tx.get(eventRef);
    if (existingEvent.exists) {
      return {
        duplicate: true,
        paymentId: (existingEvent.data()?.paymentId as string) ?? null,
        studentId: null as string | null,
        responsiblePayerUid: null as string | null,
        invoiceNumber: null as string | null,
      };
    }

    const invSnap = await tx.get(invoiceRef);
    if (!invSnap.exists) throw new Error("Invoice not found");
    const inv = mapInvoice(invSnap.id, invSnap.data() ?? {});
    if (inv.status === "void") {
      throw new Error("Cannot record payment against a voided invoice");
    }

    const newPaid = inv.amountPaidCents + params.amountCents;
    const balance = calculateInvoiceBalance({
      totalCents: inv.totalCents,
      confirmedPaidCents: newPaid,
      refundedCents: inv.amountRefundedCents,
      dueDate: inv.dueDate,
      currentStatus: inv.status,
    });

    tx.set(paymentRef, {
      transactionNumber: txNumber,
      studentId: inv.studentId,
      responsiblePayerUid: inv.responsiblePayerUid,
      invoiceId: inv.id,
      amountCents: params.amountCents,
      refundedAmountCents: 0,
      currency: inv.currency,
      paymentMethod: params.provider,
      providerReference: params.providerReference,
      providerMode: params.providerMode,
      status: "confirmed",
      verificationStatus: "verified",
      paymentDate: new Date().toISOString().slice(0, 10),
      confirmedAt: now,
      recordedByUid: `webhook:${params.provider}`,
      notes: `Verified via ${params.provider} webhook (${params.eventType})`,
      createdAt: now,
      updatedAt: now,
    });

    tx.update(invoiceRef, {
      amountPaidCents: newPaid,
      outstandingBalanceCents: balance.outstandingBalanceCents,
      status: balance.nextStatus,
      updatedAt: now,
    });

    tx.set(eventRef, {
      provider: params.provider,
      providerEventId: params.providerEventId,
      eventType: params.eventType,
      processed: true,
      invoiceId: params.invoiceId,
      paymentId: paymentRef.id,
      createdAt: now,
    });

    return {
      duplicate: false,
      paymentId: paymentRef.id,
      studentId: inv.studentId,
      responsiblePayerUid: inv.responsiblePayerUid,
      invoiceNumber: inv.invoiceNumber,
    };
  });

  if (txOutcome.duplicate || !txOutcome.studentId) {
    return { duplicate: true, paymentId: txOutcome.paymentId };
  }

  await recalculateBillingAccount(txOutcome.studentId);

  await writeAuditLog({
    action: "payment.confirmed",
    actorUid: `webhook:${params.provider}`,
    actorRole: "system",
    targetCollection: COLLECTIONS.payments,
    targetId: txOutcome.paymentId!,
    summary: `Confirmed ${params.provider} webhook payment ${txNumber} on ${txOutcome.invoiceNumber}`,
    metadata: {
      invoiceId: params.invoiceId,
      amountCents: params.amountCents,
      providerEventId: params.providerEventId,
    },
  });

  if (txOutcome.responsiblePayerUid) {
    await createInAppNotification({
      recipientUid: txOutcome.responsiblePayerUid,
      type: "payment.received",
      title: "Payment Confirmed",
      message: `Payment ${txNumber} for invoice ${txOutcome.invoiceNumber} has been confirmed.`,
      relatedEntityType: "payment",
      relatedEntityId: txOutcome.paymentId!,
    }).catch(() => undefined);
  }

  return { duplicate: false, paymentId: txOutcome.paymentId };
}

export async function getZelleSubmissionById(
  submissionId: string
): Promise<PaymentSubmissionDocument | null> {
  const db = getAdminDb();
  const doc = await db
    .collection(COLLECTIONS.paymentSubmissions)
    .doc(submissionId)
    .get();
  if (!doc.exists) return null;
  const d = doc.data() ?? {};
  return {
    id: doc.id,
    invoiceId: String(d.invoiceId ?? ""),
    studentId: String(d.studentId ?? ""),
    submittedByUid: String(d.submittedByUid ?? ""),
    paymentMethod: "zelle",
    reportedAmountCents: Number(d.reportedAmountCents ?? 0),
    currency: String(d.currency ?? "USD"),
    zelleReference: String(d.zelleReference ?? ""),
    senderName: String(d.senderName ?? ""),
    paymentDate: String(d.paymentDate ?? ""),
    proofStorageKey:
      typeof d.proofStorageKey === "string" ? d.proofStorageKey : null,
    proofFileName:
      typeof d.proofFileName === "string" ? d.proofFileName : null,
    status: (d.status as PaymentSubmissionDocument["status"]) ?? "pending",
    verificationNotes: String(d.verificationNotes ?? ""),
    verifiedByUid:
      typeof d.verifiedByUid === "string" ? d.verifiedByUid : null,
    verifiedAt: toIsoString(d.verifiedAt),
    linkedPaymentId:
      typeof d.linkedPaymentId === "string" ? d.linkedPaymentId : null,
    createdAt: toIsoString(d.createdAt) ?? "",
    updatedAt: toIsoString(d.updatedAt) ?? "",
  };
}

export async function listZelleSubmissions(filters?: {
  studentId?: string;
  status?: "pending" | "approved" | "rejected";
}): Promise<PaymentSubmissionDocument[]> {
  const db = getAdminDb();
  const snap = await db.collection(COLLECTIONS.paymentSubmissions).limit(200).get();
  let items: PaymentSubmissionDocument[] = snap.docs.map((doc) => {
    const d = doc.data();
    return {
      id: doc.id,
      invoiceId: String(d.invoiceId ?? ""),
      studentId: String(d.studentId ?? ""),
      submittedByUid: String(d.submittedByUid ?? ""),
      paymentMethod: "zelle",
      reportedAmountCents: Number(d.reportedAmountCents ?? 0),
      currency: String(d.currency ?? "USD"),
      zelleReference: String(d.zelleReference ?? ""),
      senderName: String(d.senderName ?? ""),
      paymentDate: String(d.paymentDate ?? ""),
      proofStorageKey:
        typeof d.proofStorageKey === "string" ? d.proofStorageKey : null,
      proofFileName:
        typeof d.proofFileName === "string" ? d.proofFileName : null,
      status: (d.status as PaymentSubmissionDocument["status"]) ?? "pending",
      verificationNotes: String(d.verificationNotes ?? ""),
      verifiedByUid:
        typeof d.verifiedByUid === "string" ? d.verifiedByUid : null,
      verifiedAt: toIsoString(d.verifiedAt),
      linkedPaymentId:
        typeof d.linkedPaymentId === "string" ? d.linkedPaymentId : null,
      createdAt: toIsoString(d.createdAt) ?? "",
      updatedAt: toIsoString(d.updatedAt) ?? "",
    };
  });

  if (filters?.studentId)
    items = items.filter((s) => s.studentId === filters.studentId);
  if (filters?.status) items = items.filter((s) => s.status === filters.status);
  return items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/**
 * Creates a PENDING Zelle payment submission.
 * Submitting proof NEVER confirms payment — requires explicit administrative verification.
 */
export async function submitZellePayment(params: {
  invoiceId: string;
  submittedByUid: string;
  actorRole: UserRole;
  reportedAmountCents: number;
  zelleReference: string;
  senderName: string;
  paymentDate: string;
  proofStorageKey: string | null;
  proofFileName: string | null;
}): Promise<PaymentSubmissionDocument> {
  const invoice = await getInvoiceById(params.invoiceId);
  if (!invoice) throw new Error("Invoice not found");
  if (invoice.status === "paid" || invoice.status === "void") {
    throw new Error("Invoice is already settled or voided");
  }

  const db = getAdminDb();
  const ref = db.collection(COLLECTIONS.paymentSubmissions).doc();
  const now = nowTimestamp();

  await ref.set({
    invoiceId: invoice.id,
    studentId: invoice.studentId,
    submittedByUid: params.submittedByUid,
    paymentMethod: "zelle",
    reportedAmountCents: params.reportedAmountCents,
    currency: invoice.currency,
    zelleReference: params.zelleReference,
    senderName: params.senderName,
    paymentDate: params.paymentDate,
    proofStorageKey: params.proofStorageKey,
    proofFileName: params.proofFileName,
    status: "pending",
    verificationNotes: "",
    verifiedByUid: null,
    verifiedAt: null,
    linkedPaymentId: null,
    createdAt: now,
    updatedAt: now,
  });

  await writeAuditLog({
    action: "zelle.submitted",
    actorUid: params.submittedByUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.paymentSubmissions,
    targetId: ref.id,
    summary: `Submitted pending Zelle payment reference ${params.zelleReference} for invoice ${invoice.invoiceNumber}`,
    metadata: {
      invoiceId: invoice.id,
      reportedAmountCents: params.reportedAmountCents,
    },
  });

  const all = await listZelleSubmissions({ studentId: invoice.studentId });
  return all.find((s) => s.id === ref.id)!;
}

export async function verifyZelleSubmission(params: {
  submissionId: string;
  decision: "approved" | "rejected";
  verificationNotes: string;
  actorUid: string;
  actorRole: UserRole;
}): Promise<{ submission: PaymentSubmissionDocument; payment: PaymentDocument | null }> {
  const db = getAdminDb();
  const ref = db
    .collection(COLLECTIONS.paymentSubmissions)
    .doc(params.submissionId);
  const snap = await ref.get();
  if (!snap.exists) throw new Error("Zelle submission not found");

  const d = snap.data() ?? {};
  if (d.status !== "pending") {
    throw new Error("This Zelle submission has already been processed");
  }

  let linkedPayment: PaymentDocument | null = null;
  if (params.decision === "approved") {
    linkedPayment = await recordConfirmedPayment({
      invoiceId: String(d.invoiceId),
      amountCents: Number(d.reportedAmountCents),
      paymentMethod: "zelle",
      providerReference: String(d.zelleReference ?? ""),
      providerMode: "manual",
      paymentDate: String(d.paymentDate ?? new Date().toISOString().slice(0, 10)),
      recordedByUid: params.actorUid,
      actorRole: params.actorRole,
      notes: `Zelle verified: ${params.verificationNotes}`,
    });
  }

  const now = nowTimestamp();
  await ref.update({
    status: params.decision,
    verificationNotes: params.verificationNotes,
    verifiedByUid: params.actorUid,
    verifiedAt: now,
    linkedPaymentId: linkedPayment?.id ?? null,
    updatedAt: now,
  });

  await writeAuditLog({
    action: params.decision === "approved" ? "zelle.verified" : "zelle.rejected",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.paymentSubmissions,
    targetId: params.submissionId,
    summary: `Zelle submission ${params.decision} (${String(d.zelleReference ?? "")})`,
    metadata: {
      invoiceId: d.invoiceId,
      linkedPaymentId: linkedPayment?.id ?? null,
    },
  });

  await createInAppNotification({
    recipientUid: String(d.submittedByUid ?? d.studentId),
    type: params.decision === "approved" ? "zelle.verified" : "payment.rejected",
    title:
      params.decision === "approved"
        ? "Zelle Payment Verified"
        : "Zelle Submission Rejected",
    message:
      params.decision === "approved"
        ? "Your Zelle payment has been verified and applied to your invoice."
        : `Your Zelle submission was rejected: ${params.verificationNotes}`,
    relatedEntityType: "paymentSubmission",
    relatedEntityId: params.submissionId,
  }).catch(() => undefined);

  const list = await listZelleSubmissions({ studentId: String(d.studentId) });
  return {
    submission: list.find((s) => s.id === params.submissionId)!,
    payment: linkedPayment,
  };
}

export async function listRefunds(): Promise<RefundDocument[]> {
  const db = getAdminDb();
  const snap = await db.collection(COLLECTIONS.refunds).limit(200).get();
  return snap.docs
    .map((doc) => {
      const d = doc.data();
      return {
        id: doc.id,
        idempotencyKey: String(d.idempotencyKey ?? doc.id),
        paymentId: String(d.paymentId ?? ""),
        invoiceId: String(d.invoiceId ?? ""),
        studentId: String(d.studentId ?? ""),
        paymentMethod: (d.paymentMethod as PaymentMethod) ?? "zelle",
        amountCents: Number(d.amountCents ?? 0),
        currency: String(d.currency ?? "USD"),
        reason: String(d.reason ?? ""),
        providerRefundReference:
          typeof d.providerRefundReference === "string"
            ? d.providerRefundReference
            : null,
        providerMode:
          d.providerMode === "live" || d.providerMode === "sandbox"
            ? d.providerMode
            : "manual",
        providerStatus:
          typeof d.providerStatus === "string" ? d.providerStatus : null,
        providerConfirmed: Boolean(d.providerConfirmed),
        isManualRecord: Boolean(d.isManualRecord),
        status: (d.status as RefundDocument["status"]) ?? "requested",
        failureMessage:
          typeof d.failureMessage === "string" ? d.failureMessage : null,
        processedByUid: String(d.processedByUid ?? ""),
        createdAt: toIsoString(d.createdAt) ?? "",
        updatedAt: toIsoString(d.updatedAt) ?? toIsoString(d.createdAt) ?? "",
      };
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/**
 * Provider-aware refund processor.
 * - Stripe payments execute server-side `POST /v1/refunds` with `Idempotency-Key`.
 * - PayPal payments execute server-side `POST /v2/payments/captures/{id}/refund` with `PayPal-Request-Id`.
 * - Manual Zelle/cash/bank_transfer payments record an explicit administrative manual refund
 *   (`isManualRecord: true`, `providerConfirmed: false`) and never pretend it was bank-automated.
 * - Failed, cancelled, or pending provider refunds NEVER reduce collected revenue or invoice paid balances.
 */
export async function recordRefund(params: {
  paymentId: string;
  amountCents: number;
  reason: string;
  idempotencyKey?: string;
  providerRefundReference: string | null;
  providerConfirmed: boolean;
  actorUid: string;
  actorRole: UserRole;
}): Promise<RefundDocument> {
  const db = getAdminDb();
  const idempotencyKey =
    params.idempotencyKey ??
    `ref_${params.paymentId}_${params.amountCents}_${Date.now()}`;

  // Duplicate refund request protection
  const dupSnap = await db
    .collection(COLLECTIONS.refunds)
    .where("idempotencyKey", "==", idempotencyKey)
    .limit(1)
    .get();
  if (!dupSnap.empty) {
    const existingList = await listRefunds();
    const existing = existingList.find((r) => r.id === dupSnap.docs[0].id);
    if (existing) return existing;
  }

  const payment = await getPaymentById(params.paymentId);
  if (!payment) throw new Error("Original payment not found");
  if (payment.status !== "confirmed" && payment.status !== "refunded") {
    throw new Error("Only confirmed payments may be refunded");
  }

  const check = validateRefundAmount({
    originalPaymentCents: payment.amountCents,
    alreadyRefundedCents: payment.refundedAmountCents,
    requestedRefundCents: params.amountCents,
  });
  if (!check.valid) throw new Error(check.error);

  // Execute external provider refund BEFORE applying financial balance reduction
  let status: RefundDocument["status"] = "requested";
  let providerRefundReference: string | null = params.providerRefundReference;
  let providerStatus: string | null = null;
  let providerConfirmed = false;
  let isManualRecord = false;
  let failureMessage: string | null = null;
  let providerMode: "sandbox" | "live" | "manual" = payment.providerMode;

  if (payment.paymentMethod === "stripe") {
    if (!payment.providerReference) {
      throw new Error("Stripe payment is missing original provider payment_intent reference");
    }
    const res = await executeStripeRefund({
      paymentIntentId: payment.providerReference,
      amountCents: params.amountCents,
      reason: params.reason,
      idempotencyKey,
    });
    status = res.status;
    providerRefundReference = res.providerRefundId;
    providerStatus = res.providerStatus;
    providerConfirmed = res.providerConfirmed;
    providerMode = res.mode;
    failureMessage = res.error ?? null;
  } else if (payment.paymentMethod === "paypal") {
    if (!payment.providerReference) {
      throw new Error("PayPal payment is missing original provider capture reference");
    }
    const res = await executePayPalRefund({
      captureId: payment.providerReference,
      amountCents: params.amountCents,
      currency: payment.currency,
      reason: params.reason,
      idempotencyKey,
    });
    status = res.status;
    providerRefundReference = res.providerRefundId;
    providerStatus = res.providerStatus;
    providerConfirmed = res.providerConfirmed;
    providerMode = res.mode;
    failureMessage = res.error ?? null;
  } else {
    // Manual Zelle / cash / bank_transfer: explicit administrative manual refund
    isManualRecord = true;
    providerConfirmed = false;
    providerMode = "manual";
    providerStatus = "manual_admin_recorded";
    status = "confirmed";
  }

  const paymentRef = db.collection(COLLECTIONS.payments).doc(params.paymentId);
  const refundRef = db.collection(COLLECTIONS.refunds).doc();
  const now = nowTimestamp();

  await db.runTransaction(async (tx) => {
    const paySnap = await tx.get(paymentRef);
    if (!paySnap.exists) throw new Error("Original payment not found");
    const pay = mapPayment(paySnap.id, paySnap.data() ?? {});

    const recheck = validateRefundAmount({
      originalPaymentCents: pay.amountCents,
      alreadyRefundedCents: pay.refundedAmountCents,
      requestedRefundCents: params.amountCents,
    });
    if (!recheck.valid) throw new Error(recheck.error);

    tx.set(refundRef, {
      idempotencyKey,
      paymentId: pay.id,
      invoiceId: pay.invoiceId,
      studentId: pay.studentId,
      paymentMethod: pay.paymentMethod,
      amountCents: params.amountCents,
      currency: pay.currency,
      reason: params.reason,
      providerRefundReference,
      providerMode,
      providerStatus,
      providerConfirmed,
      isManualRecord,
      status,
      failureMessage,
      processedByUid: params.actorUid,
      createdAt: now,
      updatedAt: now,
    });

    // ONLY update payment.refundedAmountCents & invoice balance when refund is confirmed
    if (status === "confirmed") {
      const invRef = db.collection(COLLECTIONS.invoices).doc(pay.invoiceId);
      const invSnap = await tx.get(invRef);
      if (!invSnap.exists) throw new Error("Linked invoice not found");
      const inv = mapInvoice(invSnap.id, invSnap.data() ?? {});

      const nextPaymentRefunded = pay.refundedAmountCents + params.amountCents;
      const nextInvRefunded = inv.amountRefundedCents + params.amountCents;
      const balance = calculateInvoiceBalance({
        totalCents: inv.totalCents,
        confirmedPaidCents: inv.amountPaidCents,
        refundedCents: nextInvRefunded,
        dueDate: inv.dueDate,
        currentStatus: inv.status,
      });

      tx.update(paymentRef, {
        refundedAmountCents: nextPaymentRefunded,
        status: nextPaymentRefunded >= pay.amountCents ? "refunded" : pay.status,
        updatedAt: now,
      });

      tx.update(invRef, {
        amountRefundedCents: nextInvRefunded,
        outstandingBalanceCents: balance.outstandingBalanceCents,
        status: balance.nextStatus,
        updatedAt: now,
      });
    }
  });

  if (status === "confirmed") {
    await recalculateBillingAccount(payment.studentId);
  }

  await writeAuditLog({
    action: "refund.recorded",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.refunds,
    targetId: refundRef.id,
    summary: `Refund ${status} (${payment.paymentMethod}) on payment ${params.paymentId}`,
    metadata: {
      paymentId: params.paymentId,
      invoiceId: payment.invoiceId,
      amountCents: params.amountCents,
      status,
      providerConfirmed,
      isManualRecord,
    },
  });

  if (status === "confirmed") {
    await createInAppNotification({
      recipientUid: payment.studentId,
      type: "refund.processed",
      title: "Refund Confirmed",
      message: `A refund has been confirmed on your account (${params.reason}).`,
      relatedEntityType: "refund",
      relatedEntityId: refundRef.id,
    }).catch(() => undefined);
  }

  return {
    id: refundRef.id,
    idempotencyKey,
    paymentId: params.paymentId,
    invoiceId: payment.invoiceId,
    studentId: payment.studentId,
    paymentMethod: payment.paymentMethod,
    amountCents: params.amountCents,
    currency: payment.currency,
    reason: params.reason,
    providerRefundReference,
    providerMode,
    providerStatus,
    providerConfirmed,
    isManualRecord,
    status,
    failureMessage,
    processedByUid: params.actorUid,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

export async function listDiscounts(): Promise<DiscountDocument[]> {
  const db = getAdminDb();
  const snap = await db.collection(COLLECTIONS.discounts).limit(150).get();
  return snap.docs.map((doc) => {
    const d = doc.data();
    return {
      id: doc.id,
      code: String(d.code ?? doc.id),
      name: String(d.name ?? ""),
      description: String(d.description ?? ""),
      category: (d.category as DiscountCategory) ?? "promotional",
      type: (d.type as DiscountType) ?? "percentage",
      value: Number(d.value ?? 0),
      eligibilityRules: String(d.eligibilityRules ?? ""),
      startDate: String(d.startDate ?? ""),
      endDate: typeof d.endDate === "string" ? d.endDate : null,
      maxDurationMonths:
        typeof d.maxDurationMonths === "number" ? d.maxDurationMonths : null,
      approvalAuthority: String(d.approvalAuthority ?? ""),
      status: d.status === "inactive" ? "inactive" : "active",
      createdByUid: String(d.createdByUid ?? ""),
      createdAt: toIsoString(d.createdAt) ?? "",
      updatedAt: toIsoString(d.updatedAt) ?? "",
    };
  });
}

export async function listScholarships(): Promise<ScholarshipDocument[]> {
  const db = getAdminDb();
  const snap = await db.collection(COLLECTIONS.scholarships).limit(150).get();
  return snap.docs.map((doc) => {
    const d = doc.data();
    return {
      id: doc.id,
      code: String(d.code ?? doc.id),
      name: String(d.name ?? ""),
      description: String(d.description ?? ""),
      type: (d.type as DiscountType) ?? "percentage",
      value: Number(d.value ?? 0),
      eligibilityRules: String(d.eligibilityRules ?? ""),
      startDate: String(d.startDate ?? ""),
      endDate: typeof d.endDate === "string" ? d.endDate : null,
      maxDurationMonths:
        typeof d.maxDurationMonths === "number" ? d.maxDurationMonths : null,
      approvalAuthority: String(d.approvalAuthority ?? ""),
      status: d.status === "inactive" ? "inactive" : "active",
      createdByUid: String(d.createdByUid ?? ""),
      createdAt: toIsoString(d.createdAt) ?? "",
      updatedAt: toIsoString(d.updatedAt) ?? "",
    };
  });
}

export async function createDiscountOrScholarship(params: {
  entity: "discount" | "scholarship";
  actorUid: string;
  actorRole: UserRole;
  input: {
    code: string;
    name: string;
    description: string;
    category: DiscountCategory;
    type: DiscountType;
    value: number;
    eligibilityRules: string;
    startDate: string;
    endDate: string | null;
    maxDurationMonths: number | null;
    approvalAuthority: string;
  };
}): Promise<{ id: string }> {
  const db = getAdminDb();
  const col =
    params.entity === "scholarship"
      ? COLLECTIONS.scholarships
      : COLLECTIONS.discounts;
  const ref = db.collection(col).doc();
  const now = nowTimestamp();

  await ref.set({
    ...params.input,
    status: "active",
    createdByUid: params.actorUid,
    createdAt: now,
    updatedAt: now,
  });

  await writeAuditLog({
    action:
      params.entity === "scholarship"
        ? "scholarship.created"
        : "discount.created",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: col,
    targetId: ref.id,
    summary: `Created ${params.entity} "${params.input.name}" (${params.input.code})`,
    metadata: { type: params.input.type, value: params.input.value },
  });

  return { id: ref.id };
}

export async function listStudentDiscountAssignments(filters?: {
  studentId?: string;
  activeOnly?: boolean;
}): Promise<StudentDiscountAssignmentDocument[]> {
  const db = getAdminDb();
  const snap = await db
    .collection(COLLECTIONS.studentDiscountAssignments)
    .limit(200)
    .get();
  let items: StudentDiscountAssignmentDocument[] = snap.docs.map((doc) => {
    const d = doc.data();
    return {
      id: doc.id,
      studentId: String(d.studentId ?? ""),
      sourceType: d.sourceType === "scholarship" ? "scholarship" : "discount",
      sourceId: String(d.sourceId ?? ""),
      name: String(d.name ?? ""),
      type: (d.type as DiscountType) ?? "percentage",
      value: Number(d.value ?? 0),
      startDate: String(d.startDate ?? ""),
      endDate: typeof d.endDate === "string" ? d.endDate : null,
      status:
        (d.status as StudentDiscountAssignmentDocument["status"]) ?? "active",
      approvedByUid: String(d.approvedByUid ?? ""),
      createdAt: toIsoString(d.createdAt) ?? "",
    };
  });

  if (filters?.studentId)
    items = items.filter((a) => a.studentId === filters.studentId);
  if (filters?.activeOnly) items = items.filter((a) => a.status === "active");
  return items;
}

export async function assignDiscountOrScholarshipToStudent(params: {
  studentId: string;
  sourceType: "discount" | "scholarship";
  sourceId: string;
  startDate: string;
  endDate: string | null;
  actorUid: string;
  actorRole: UserRole;
}): Promise<{ id: string }> {
  const db = getAdminDb();
  const col =
    params.sourceType === "scholarship"
      ? COLLECTIONS.scholarships
      : COLLECTIONS.discounts;
  const sourceSnap = await db.collection(col).doc(params.sourceId).get();
  if (!sourceSnap.exists) throw new Error(`${params.sourceType} not found`);
  const sd = sourceSnap.data() ?? {};

  const ref = db.collection(COLLECTIONS.studentDiscountAssignments).doc();
  await ref.set({
    studentId: params.studentId,
    sourceType: params.sourceType,
    sourceId: params.sourceId,
    name: String(sd.name ?? ""),
    type: sd.type ?? "percentage",
    value: Number(sd.value ?? 0),
    startDate: params.startDate,
    endDate: params.endDate,
    status: "active",
    approvedByUid: params.actorUid,
    createdAt: nowTimestamp(),
  });

  await writeAuditLog({
    action: "discount.assigned",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.studentDiscountAssignments,
    targetId: ref.id,
    summary: `Assigned ${params.sourceType} "${String(sd.name ?? "")}" to student ${params.studentId}`,
    metadata: { studentId: params.studentId, sourceId: params.sourceId },
  });

  if (params.sourceType === "scholarship") {
    await createInAppNotification({
      recipientUid: params.studentId,
      type: "scholarship.awarded",
      title: "Scholarship Awarded",
      message: `You have been awarded "${String(sd.name ?? "Institutional Scholarship")}".`,
      relatedEntityType: "scholarship",
      relatedEntityId: params.sourceId,
    }).catch(() => undefined);
  }

  return { id: ref.id };
}
