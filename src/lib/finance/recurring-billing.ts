import { getAdminDb } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { nowTimestamp, toIsoString } from "@/lib/firebase/timestamps";
import type { UserRole } from "@/lib/auth/roles";
import type {
  BillingAccountDocument,
  BillingRunDocument,
  BillingRunFailureItem,
  BillingScheduleDocument,
  StudentDiscountAssignmentDocument,
} from "@/lib/db/finance-models";
import {
  buildRecurringInvoiceIdempotencyKey,
  calculateInvoiceTotals,
} from "./billing-engine";
import {
  getFinancialSettings,
  listStudentDiscountAssignments,
  recalculateBillingAccount,
} from "@/lib/db/repositories/finance.repository";
import { writeAuditLog } from "@/lib/db/repositories/audit-logs.repository";
import { createInAppNotification } from "@/lib/db/repositories/notifications.repository";

export interface PlannedRecurringInvoice {
  eligible: boolean;
  skipReason?: "inactive_schedule" | "before_start_date";
  idempotencyKey: string;
  deterministicInvoiceId: string;
  unitAmountCents: number;
  currency: string;
  appliedDiscountIds: string[];
  subtotalCents: number;
  discountTotalCents: number;
  taxTotalCents: number;
  totalCents: number;
  dueDate: string;
  description: string;
}

/**
 * Pure, deterministic planner for a single recurring billing schedule in a target `YYYY-MM` period.
 * - Skips paused or cancelled schedules.
 * - Preserves historical pricing via `billingAccount.agreedPricingSnapshot` when present.
 * - Applies active student discounts/scholarships valid for the billing period.
 * - Produces a deterministic document ID so concurrent transactions cannot duplicate invoices.
 */
export function planMonthlyInvoiceForSchedule(params: {
  schedule: BillingScheduleDocument;
  billingPeriod: string; // YYYY-MM
  billingAccount: BillingAccountDocument | null;
  activeDiscounts: StudentDiscountAssignmentDocument[];
  taxRateBasisPoints: number;
  defaultDueDays: number;
}): PlannedRecurringInvoice {
  const { schedule, billingPeriod, billingAccount } = params;
  const idempotencyKey = buildRecurringInvoiceIdempotencyKey(
    schedule.id,
    billingPeriod
  );
  const deterministicInvoiceId = `inv_${idempotencyKey}`;

  if (schedule.status !== "active") {
    return {
      eligible: false,
      skipReason: "inactive_schedule",
      idempotencyKey,
      deterministicInvoiceId,
      unitAmountCents: 0,
      currency: schedule.currency,
      appliedDiscountIds: [],
      subtotalCents: 0,
      discountTotalCents: 0,
      taxTotalCents: 0,
      totalCents: 0,
      dueDate: "",
      description: "",
    };
  }

  const startPeriod = schedule.billingStartDate.slice(0, 7);
  if (billingPeriod < startPeriod) {
    return {
      eligible: false,
      skipReason: "before_start_date",
      idempotencyKey,
      deterministicInvoiceId,
      unitAmountCents: 0,
      currency: schedule.currency,
      appliedDiscountIds: [],
      subtotalCents: 0,
      discountTotalCents: 0,
      taxTotalCents: 0,
      totalCents: 0,
      dueDate: "",
      description: "",
    };
  }

  // Respect student's agreedPricingSnapshot to preserve historical pricing
  const unitAmountCents =
    billingAccount?.agreedPricingSnapshot?.monthlyTuitionCents ??
    schedule.monthlyAmountCents;
  const currency =
    billingAccount?.agreedPricingSnapshot?.currency ?? schedule.currency;

  const periodFirstDay = `${billingPeriod}-01`;
  const applicableDiscounts = params.activeDiscounts.filter((d) => {
    if (d.status !== "active") return false;
    if (d.startDate && periodFirstDay < d.startDate.slice(0, 10)) return false;
    if (d.endDate && periodFirstDay > d.endDate.slice(0, 10)) return false;
    return true;
  });

  const description = billingAccount?.agreedPricingSnapshot?.planName
    ? `${billingAccount.agreedPricingSnapshot.planName} — Monthly Tuition (${billingPeriod})`
    : `Monthly Tuition (${billingPeriod})`;

  const totals = calculateInvoiceTotals({
    lineItems: [
      {
        description,
        category: "monthly_tuition",
        quantity: 1,
        unitAmountCents,
      },
    ],
    discounts: applicableDiscounts.map((d) => ({ type: d.type, value: d.value })),
    taxRateBasisPoints: params.taxRateBasisPoints,
  });

  const clampedDay = Math.min(28, Math.max(1, schedule.billingDayOfMonth || 1));
  const dueDay = Math.min(28, clampedDay + Math.max(0, params.defaultDueDays));
  const dueDate = `${billingPeriod}-${String(dueDay).padStart(2, "0")}`;

  return {
    eligible: true,
    idempotencyKey,
    deterministicInvoiceId,
    unitAmountCents,
    currency,
    appliedDiscountIds: applicableDiscounts.map((d) => d.id),
    subtotalCents: totals.subtotalCents,
    discountTotalCents: totals.discountTotalCents,
    taxTotalCents: totals.taxTotalCents,
    totalCents: totals.totalCents,
    dueDate,
    description,
  };
}

export function computeNextMonthlyBillingDate(
  billingPeriod: string,
  billingDayOfMonth: number
): string {
  const [yStr, mStr] = billingPeriod.split("-");
  const year = Number(yStr);
  const month = Number(mStr); // 1-12
  const nextYear = month === 12 ? year + 1 : year;
  const nextMonth = month === 12 ? 1 : month + 1;
  const clampedDay = Math.min(28, Math.max(1, billingDayOfMonth || 1));
  return `${nextYear}-${String(nextMonth).padStart(2, "0")}-${String(clampedDay).padStart(2, "0")}`;
}

/**
 * Transactional monthly invoice generator for active `billingSchedules`.
 * - Never charges payment methods automatically.
 * - Uses deterministic invoice IDs inside Firestore transactions to eliminate concurrent duplicates.
 * - Records every run result and failure list in `billingRuns` for admin inspection and safe retry.
 */
export async function runMonthlyBillingGeneration(params: {
  billingPeriod: string; // YYYY-MM
  triggerSource: "vercel_cron" | "admin_manual" | "admin_retry";
  triggeredByUid: string;
  actorRole: UserRole | "system";
  retryScheduleIds?: string[];
}): Promise<BillingRunDocument> {
  const db = getAdminDb();
  const startedAtIso = new Date().toISOString();
  const settings = await getFinancialSettings();

  const schedSnap = await db
    .collection(COLLECTIONS.billingSchedules)
    .limit(500)
    .get();

  let schedules: BillingScheduleDocument[] = schedSnap.docs.map((doc) => {
    const d = doc.data();
    return {
      id: doc.id,
      studentId: String(d.studentId ?? ""),
      responsiblePayerUid: String(d.responsiblePayerUid ?? d.studentId ?? ""),
      tuitionPlanId: String(d.tuitionPlanId ?? ""),
      programId: String(d.programId ?? ""),
      monthlyAmountCents: Number(d.monthlyAmountCents ?? 0),
      currency: String(d.currency ?? settings.currency),
      billingStartDate: String(d.billingStartDate ?? ""),
      billingDayOfMonth: Number(d.billingDayOfMonth ?? 1),
      nextBillingDate: String(d.nextBillingDate ?? ""),
      gracePeriodDays: Number(d.gracePeriodDays ?? settings.gracePeriodDays),
      status:
        d.status === "paused" || d.status === "cancelled"
          ? d.status
          : "active",
      createdAt: toIsoString(d.createdAt) ?? "",
      updatedAt: toIsoString(d.updatedAt) ?? "",
    };
  });

  if (params.retryScheduleIds && params.retryScheduleIds.length > 0) {
    const retrySet = new Set(params.retryScheduleIds);
    schedules = schedules.filter((s) => retrySet.has(s.id));
  }

  let totalActiveSchedules = 0;
  let generatedCount = 0;
  let skippedDuplicateCount = 0;
  let skippedInactiveCount = 0;
  const generatedInvoiceIds: string[] = [];
  const failures: BillingRunFailureItem[] = [];
  const issueDate = new Date().toISOString().slice(0, 10);

  for (const schedule of schedules) {
    if (schedule.status !== "active") {
      skippedInactiveCount += 1;
      continue;
    }
    totalActiveSchedules += 1;

    try {
      const [accSnap, discounts] = await Promise.all([
        db.collection(COLLECTIONS.billingAccounts).doc(schedule.studentId).get(),
        listStudentDiscountAssignments({
          studentId: schedule.studentId,
          activeOnly: true,
        }),
      ]);

      const billingAccount = accSnap.exists
        ? ({
            id: accSnap.id,
            ...(accSnap.data() ?? {}),
          } as BillingAccountDocument)
        : null;

      const plan = planMonthlyInvoiceForSchedule({
        schedule,
        billingPeriod: params.billingPeriod,
        billingAccount,
        activeDiscounts: discounts,
        taxRateBasisPoints: settings.taxRateBasisPoints,
        defaultDueDays: settings.defaultDueDays,
      });

      if (!plan.eligible) {
        skippedInactiveCount += 1;
        continue;
      }

      const invoiceRef = db
        .collection(COLLECTIONS.invoices)
        .doc(plan.deterministicInvoiceId);
      const scheduleRef = db
        .collection(COLLECTIONS.billingSchedules)
        .doc(schedule.id);
      const invoiceNumber = `${settings.invoicePrefix}-${params.billingPeriod.replace("-", "")}-${schedule.id
        .slice(0, 6)
        .toUpperCase()}`;
      const now = nowTimestamp();

      const created = await db.runTransaction(async (tx) => {
        const existingInv = await tx.get(invoiceRef);
        if (existingInv.exists) {
          return false;
        }

        tx.set(invoiceRef, {
          invoiceNumber,
          idempotencyKey: plan.idempotencyKey,
          studentId: schedule.studentId,
          responsiblePayerUid: schedule.responsiblePayerUid,
          programId: schedule.programId,
          billingScheduleId: schedule.id,
          billingPeriod: params.billingPeriod,
          currency: plan.currency,
          lineItems: [
            {
              id: "li_1",
              description: plan.description,
              category: "monthly_tuition",
              quantity: 1,
              unitAmountCents: plan.unitAmountCents,
              lineTotalCents: plan.subtotalCents,
            },
          ],
          appliedDiscountIds: plan.appliedDiscountIds,
          subtotalCents: plan.subtotalCents,
          discountTotalCents: plan.discountTotalCents,
          taxRateBasisPoints: settings.taxRateBasisPoints,
          taxTotalCents: plan.taxTotalCents,
          totalCents: plan.totalCents,
          amountPaidCents: 0,
          amountRefundedCents: 0,
          outstandingBalanceCents: plan.totalCents,
          issueDate,
          dueDate: plan.dueDate,
          status: "issued",
          notes: `Generated automatically for recurring billing period ${params.billingPeriod}`,
          createdByUid: params.triggeredByUid,
          createdAt: now,
          updatedAt: now,
        });

        tx.update(scheduleRef, {
          nextBillingDate: computeNextMonthlyBillingDate(
            params.billingPeriod,
            schedule.billingDayOfMonth
          ),
          updatedAt: now,
        });

        return true;
      });

      if (!created) {
        skippedDuplicateCount += 1;
        continue;
      }

      generatedCount += 1;
      generatedInvoiceIds.push(plan.deterministicInvoiceId);

      await recalculateBillingAccount(schedule.studentId);

      await createInAppNotification({
        recipientUid: schedule.responsiblePayerUid,
        type: "invoice.issued",
        title: "Monthly Tuition Invoice Issued",
        message: `Invoice ${invoiceNumber} for ${params.billingPeriod} is due on ${plan.dueDate}.`,
        relatedEntityType: "invoice",
        relatedEntityId: plan.deterministicInvoiceId,
      }).catch(() => undefined);
    } catch (err) {
      failures.push({
        scheduleId: schedule.id,
        studentId: schedule.studentId,
        error: err instanceof Error ? err.message : "Unknown billing error",
      });
    }
  }

  const completedAtIso = new Date().toISOString();
  const status: BillingRunDocument["status"] =
    failures.length === 0
      ? "completed"
      : generatedCount > 0 || skippedDuplicateCount > 0
        ? "partial_failure"
        : "failed";

  const runRef = db.collection(COLLECTIONS.billingRuns).doc();
  const runDoc: BillingRunDocument = {
    id: runRef.id,
    billingPeriod: params.billingPeriod,
    triggerSource: params.triggerSource,
    triggeredByUid: params.triggeredByUid,
    status,
    totalActiveSchedules,
    generatedCount,
    skippedDuplicateCount,
    skippedInactiveCount,
    failedCount: failures.length,
    generatedInvoiceIds,
    failures,
    startedAt: startedAtIso,
    completedAt: completedAtIso,
  };

  await runRef.set({
    ...runDoc,
    createdAt: nowTimestamp(),
  });

  await writeAuditLog({
    action: "billing_run.executed",
    actorUid: params.triggeredByUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.billingRuns,
    targetId: runRef.id,
    summary: `Monthly billing run (${params.billingPeriod}): ${generatedCount} generated, ${skippedDuplicateCount} duplicates skipped, ${failures.length} failed`,
    metadata: {
      billingPeriod: params.billingPeriod,
      triggerSource: params.triggerSource,
      status,
      generatedCount,
      skippedDuplicateCount,
      failedCount: failures.length,
    },
  });

  return runDoc;
}

export async function listBillingRuns(limit = 50): Promise<BillingRunDocument[]> {
  const db = getAdminDb();
  const snap = await db.collection(COLLECTIONS.billingRuns).limit(limit).get();
  return snap.docs
    .map((doc) => {
      const d = doc.data();
      return {
        id: doc.id,
        billingPeriod: String(d.billingPeriod ?? ""),
        triggerSource:
          (d.triggerSource as BillingRunDocument["triggerSource"]) ?? "admin_manual",
        triggeredByUid: String(d.triggeredByUid ?? ""),
        status: (d.status as BillingRunDocument["status"]) ?? "completed",
        totalActiveSchedules: Number(d.totalActiveSchedules ?? 0),
        generatedCount: Number(d.generatedCount ?? 0),
        skippedDuplicateCount: Number(d.skippedDuplicateCount ?? 0),
        skippedInactiveCount: Number(d.skippedInactiveCount ?? 0),
        failedCount: Number(d.failedCount ?? 0),
        generatedInvoiceIds: Array.isArray(d.generatedInvoiceIds)
          ? d.generatedInvoiceIds.map(String)
          : [],
        failures: Array.isArray(d.failures)
          ? (d.failures as BillingRunFailureItem[])
          : [],
        startedAt: String(d.startedAt ?? ""),
        completedAt: String(d.completedAt ?? ""),
      };
    })
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt));
}
