import type {
  DiscountType,
  InvoiceLineItem,
  InvoiceStatus,
} from "@/lib/db/finance-models";

export function formatCents(cents: number, currency = "USD"): string {
  const amount = cents / 100;
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

export function calculateDiscountAmountCents(
  subtotalCents: number,
  discounts: Array<{ type: DiscountType; value: number }>
): number {
  if (subtotalCents <= 0 || discounts.length === 0) return 0;
  let totalDiscount = 0;

  for (const d of discounts) {
    if (d.type === "percentage") {
      const clampedPct = Math.min(100, Math.max(0, d.value));
      totalDiscount += Math.round((subtotalCents * clampedPct) / 100);
    } else {
      totalDiscount += Math.max(0, Math.round(d.value));
    }
  }

  return Math.min(subtotalCents, totalDiscount);
}

/**
 * Computes invoice subtotal, discounts, optional configured tax (0 by default), and total.
 */
export function calculateInvoiceTotals(params: {
  lineItems: Array<Omit<InvoiceLineItem, "id" | "lineTotalCents">>;
  discounts?: Array<{ type: DiscountType; value: number }>;
  taxRateBasisPoints?: number;
}): {
  lineItems: InvoiceLineItem[];
  subtotalCents: number;
  discountTotalCents: number;
  taxTotalCents: number;
  totalCents: number;
} {
  const lineItems: InvoiceLineItem[] = params.lineItems.map((item, idx) => ({
    id: `li_${idx + 1}`,
    description: item.description,
    category: item.category,
    quantity: item.quantity,
    unitAmountCents: item.unitAmountCents,
    lineTotalCents: item.quantity * item.unitAmountCents,
  }));

  const subtotalCents = lineItems.reduce((sum, li) => sum + li.lineTotalCents, 0);
  const discountTotalCents = calculateDiscountAmountCents(
    subtotalCents,
    params.discounts ?? []
  );
  const taxableBase = Math.max(0, subtotalCents - discountTotalCents);
  const bps = Math.max(0, params.taxRateBasisPoints ?? 0);
  const taxTotalCents = bps > 0 ? Math.round((taxableBase * bps) / 10000) : 0;
  const totalCents = taxableBase + taxTotalCents;

  return {
    lineItems,
    subtotalCents,
    discountTotalCents,
    taxTotalCents,
    totalCents,
  };
}

/**
 * Computes remaining balance and authoritative invoice status from confirmed payments & refunds.
 */
export function calculateInvoiceBalance(params: {
  totalCents: number;
  confirmedPaidCents: number;
  refundedCents: number;
  dueDate: string;
  currentStatus: InvoiceStatus;
  todayIso?: string;
}): {
  netPaidCents: number;
  outstandingBalanceCents: number;
  nextStatus: InvoiceStatus;
} {
  if (params.currentStatus === "void" || params.currentStatus === "draft") {
    return {
      netPaidCents: 0,
      outstandingBalanceCents:
        params.currentStatus === "void" ? 0 : params.totalCents,
      nextStatus: params.currentStatus,
    };
  }

  const netPaidCents = Math.max(
    0,
    params.confirmedPaidCents - params.refundedCents
  );
  const outstandingBalanceCents = Math.max(0, params.totalCents - netPaidCents);
  const today = params.todayIso ?? new Date().toISOString().slice(0, 10);

  let nextStatus: InvoiceStatus;
  if (
    params.refundedCents > 0 &&
    params.refundedCents >= params.confirmedPaidCents &&
    params.confirmedPaidCents > 0
  ) {
    nextStatus = "refunded";
  } else if (outstandingBalanceCents === 0 && params.totalCents > 0) {
    nextStatus = "paid";
  } else if (netPaidCents > 0) {
    nextStatus = "partially_paid";
  } else if (params.dueDate < today) {
    nextStatus = "overdue";
  } else {
    nextStatus = "issued";
  }

  return { netPaidCents, outstandingBalanceCents, nextStatus };
}

export function buildRecurringInvoiceIdempotencyKey(
  billingScheduleId: string,
  billingPeriod: string
): string {
  return `rec_${billingScheduleId}_${billingPeriod}`.replace(/[^a-zA-Z0-9_-]/g, "_");
}

export function validateRefundAmount(params: {
  originalPaymentCents: number;
  alreadyRefundedCents: number;
  requestedRefundCents: number;
}): { valid: boolean; error?: string; remainingRefundableCents: number } {
  const remainingRefundableCents = Math.max(
    0,
    params.originalPaymentCents - params.alreadyRefundedCents
  );
  if (params.requestedRefundCents <= 0) {
    return {
      valid: false,
      error: "Refund amount must be greater than zero",
      remainingRefundableCents,
    };
  }
  if (params.requestedRefundCents > remainingRefundableCents) {
    return {
      valid: false,
      error: `Requested refund exceeds remaining refundable balance (${formatCents(remainingRefundableCents)})`,
      remainingRefundableCents,
    };
  }
  return { valid: true, remainingRefundableCents };
}
