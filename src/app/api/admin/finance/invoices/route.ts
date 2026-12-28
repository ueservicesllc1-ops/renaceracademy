import { NextRequest, NextResponse } from "next/server";
import { AuthorizationError, requirePermission } from "@/lib/auth/server-auth";
import { createInvoiceSchema, type InvoiceStatus } from "@/lib/db/finance-models";
import {
  createInvoice,
  listInvoices,
} from "@/lib/db/repositories/finance.repository";
import { buildRecurringInvoiceIdempotencyKey } from "@/lib/finance/billing-engine";

export async function GET(request: NextRequest) {
  try {
    await requirePermission("invoices:read");
    const sp = request.nextUrl.searchParams;
    const items = await listInvoices({
      studentId: sp.get("studentId") || undefined,
      programId: sp.get("programId") || undefined,
      status: (sp.get("status") as InvoiceStatus) || undefined,
    });
    return NextResponse.json({ items });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json({ error: "Failed to load invoices" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requirePermission("invoices:write");
    const parsed = createInvoiceSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid invoice payload" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const idempotencyKey = d.billingScheduleId
      ? buildRecurringInvoiceIdempotencyKey(d.billingScheduleId, d.billingPeriod)
      : null;

    const item = await createInvoice({
      actorUid: user.uid,
      actorRole: user.role,
      studentId: d.studentId,
      responsiblePayerUid: d.responsiblePayerUid,
      programId: d.programId ?? null,
      billingScheduleId: d.billingScheduleId ?? null,
      billingPeriod: d.billingPeriod,
      idempotencyKey,
      currency: d.currency,
      lineItems: d.lineItems,
      appliedDiscountIds: d.appliedDiscountIds,
      dueDate: d.dueDate,
      status: d.status,
      notes: d.notes,
    });

    return NextResponse.json({ item }, { status: 201 });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to create invoice" },
      { status: 400 }
    );
  }
}
