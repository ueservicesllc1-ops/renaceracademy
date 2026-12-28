import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthorizationError, requirePermission } from "@/lib/auth/server-auth";
import {
  listBillingRuns,
  runMonthlyBillingGeneration,
} from "@/lib/finance/recurring-billing";

const triggerRunSchema = z.object({
  billingPeriod: z.string().regex(/^\d{4}-\d{2}$/, "Billing period must be YYYY-MM"),
  retryScheduleIds: z.array(z.string().trim().min(1)).optional(),
});

export async function GET() {
  try {
    await requirePermission("finance:read");
    const runs = await listBillingRuns();
    return NextResponse.json({ runs });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json(
      { error: "Failed to load billing run history" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requirePermission("invoices:write");
    const parsed = triggerRunSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid billing run request" },
        { status: 400 }
      );
    }

    const isRetry = Boolean(
      parsed.data.retryScheduleIds && parsed.data.retryScheduleIds.length > 0
    );

    const run = await runMonthlyBillingGeneration({
      billingPeriod: parsed.data.billingPeriod,
      triggerSource: isRetry ? "admin_retry" : "admin_manual",
      triggeredByUid: user.uid,
      actorRole: user.role,
      retryScheduleIds: parsed.data.retryScheduleIds,
    });

    return NextResponse.json({ run }, { status: 201 });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to run monthly billing" },
      { status: 400 }
    );
  }
}
