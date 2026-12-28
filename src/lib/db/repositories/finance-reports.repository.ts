import type { PaymentMethod } from "@/lib/db/finance-models";
import {
  listInvoices,
  listPayments,
  listRefunds,
  listZelleSubmissions,
} from "./finance.repository";

export interface FinanceReportSummary {
  totalConfirmedCollectionsCents: number;
  collectionsThisMonthCents: number;
  totalInvoicedCents: number;
  totalOutstandingReceivablesCents: number;
  overdueInvoicesCount: number;
  overdueAmountCents: number;
  pendingZelleVerificationsCount: number;
  pendingZelleAmountCents: number;
  enrollmentFeesInvoicedCents: number;
  tuitionInvoicedCents: number;
  totalRefundsCents: number;
  totalDiscountsGrantedCents: number;
  paymentMethodBreakdown: Record<PaymentMethod, number>;
}

/**
 * Computes institutional financial metrics strictly from real Firestore documents.
 * Collected revenue counts ONLY verified, confirmed payments (never unverified Zelle submissions).
 */
export async function getFinanceReportSummary(filters?: {
  programId?: string;
  studentId?: string;
  startDate?: string;
  endDate?: string;
  paymentMethod?: PaymentMethod;
}): Promise<FinanceReportSummary> {
  const [invoices, payments, refunds, pendingZelle] = await Promise.all([
    listInvoices({
      programId: filters?.programId,
      studentId: filters?.studentId,
    }),
    listPayments({
      studentId: filters?.studentId,
      paymentMethod: filters?.paymentMethod,
    }),
    listRefunds(),
    listZelleSubmissions({
      studentId: filters?.studentId,
      status: "pending",
    }),
  ]);

  const filteredInvoices = invoices.filter((inv) => {
    if (inv.status === "void" || inv.status === "draft") return false;
    if (filters?.startDate && inv.issueDate < filters.startDate) return false;
    if (filters?.endDate && inv.issueDate > filters.endDate) return false;
    return true;
  });

  const confirmedPayments = payments.filter((p) => {
    if (p.status !== "confirmed" && p.status !== "refunded") return false;
    if (p.verificationStatus !== "verified") return false;
    if (filters?.startDate && p.paymentDate < filters.startDate) return false;
    if (filters?.endDate && p.paymentDate > filters.endDate) return false;
    return true;
  });

  const thisMonthPrefix = new Date().toISOString().slice(0, 7);
  const totalConfirmedCollectionsCents = confirmedPayments.reduce(
    (sum, p) => sum + p.amountCents,
    0
  );
  const collectionsThisMonthCents = confirmedPayments
    .filter((p) => p.paymentDate.startsWith(thisMonthPrefix))
    .reduce((sum, p) => sum + p.amountCents, 0);

  const totalInvoicedCents = filteredInvoices.reduce(
    (sum, i) => sum + i.totalCents,
    0
  );
  const totalOutstandingReceivablesCents = filteredInvoices.reduce(
    (sum, i) => sum + i.outstandingBalanceCents,
    0
  );
  const overdueInvoices = filteredInvoices.filter((i) => i.status === "overdue");
  const overdueInvoicesCount = overdueInvoices.length;
  const overdueAmountCents = overdueInvoices.reduce(
    (sum, i) => sum + i.outstandingBalanceCents,
    0
  );

  let enrollmentFeesInvoicedCents = 0;
  let tuitionInvoicedCents = 0;
  for (const inv of filteredInvoices) {
    for (const li of inv.lineItems) {
      if (li.category === "enrollment_fee") {
        enrollmentFeesInvoicedCents += li.lineTotalCents;
      } else if (li.category === "monthly_tuition") {
        tuitionInvoicedCents += li.lineTotalCents;
      }
    }
  }

  const totalDiscountsGrantedCents = filteredInvoices.reduce(
    (sum, i) => sum + i.discountTotalCents,
    0
  );
  const totalRefundsCents = refunds
    .filter(
      (r) =>
        r.status === "confirmed" &&
        (!filters?.studentId || r.studentId === filters.studentId)
    )
    .reduce((sum, r) => sum + r.amountCents, 0);

  const paymentMethodBreakdown: Record<PaymentMethod, number> = {
    stripe: 0,
    paypal: 0,
    zelle: 0,
    cash: 0,
    bank_transfer: 0,
  };
  for (const p of confirmedPayments) {
    paymentMethodBreakdown[p.paymentMethod] += p.amountCents;
  }

  return {
    totalConfirmedCollectionsCents,
    collectionsThisMonthCents,
    totalInvoicedCents,
    totalOutstandingReceivablesCents,
    overdueInvoicesCount,
    overdueAmountCents,
    pendingZelleVerificationsCount: pendingZelle.length,
    pendingZelleAmountCents: pendingZelle.reduce(
      (sum, z) => sum + z.reportedAmountCents,
      0
    ),
    enrollmentFeesInvoicedCents,
    tuitionInvoicedCents,
    totalRefundsCents,
    totalDiscountsGrantedCents,
    paymentMethodBreakdown,
  };
}
