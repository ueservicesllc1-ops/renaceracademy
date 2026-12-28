import { NextRequest, NextResponse } from "next/server";
import { getServerCronSecret } from "@/lib/env";
import { verifyBearerCronSecret } from "@/lib/finance/providers";
import { runMonthlyBillingGeneration } from "@/lib/finance/recurring-billing";

/**
 * Scheduled Monthly Tuition Invoice Generation Endpoint (Vercel Cron compatible).
 * Authenticated strictly via `Authorization: Bearer <CRON_SECRET>`.
 * Never charges payment methods automatically.
 */
export async function POST(request: NextRequest) {
  const cron = getServerCronSecret();
  if (!cron.configured || !cron.secret) {
    return NextResponse.json(
      { error: "CRON_SECRET is not configured in server environment" },
      { status: 503 }
    );
  }

  const authHeader = request.headers.get("authorization");
  if (!verifyBearerCronSecret(authHeader, cron.secret)) {
    return NextResponse.json({ error: "Unauthorized cron request" }, { status: 401 });
  }

  const periodParam =
    request.nextUrl.searchParams.get("billingPeriod") ??
    new Date().toISOString().slice(0, 7);
  if (!/^\d{4}-\d{2}$/.test(periodParam)) {
    return NextResponse.json(
      { error: "billingPeriod must be YYYY-MM" },
      { status: 400 }
    );
  }

  try {
    const run = await runMonthlyBillingGeneration({
      billingPeriod: periodParam,
      triggerSource: "vercel_cron",
      triggeredByUid: "cron:monthly-billing",
      actorRole: "system",
    });

    return NextResponse.json({ run });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Monthly billing run failed" },
      { status: 500 }
    );
  }
}

// Vercel Cron invokes configured paths with GET by default
export async function GET(request: NextRequest) {
  return POST(request);
}
