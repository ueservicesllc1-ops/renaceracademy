import { NextRequest, NextResponse } from "next/server";
import { AuthorizationError, requirePermission } from "@/lib/auth/server-auth";
import type { PaymentMethod } from "@/lib/db/finance-models";
import { getFinanceReportSummary } from "@/lib/db/repositories/finance-reports.repository";

export async function GET(request: NextRequest) {
  try {
    await requirePermission("finance_reports:read");
    const sp = request.nextUrl.searchParams;
    const summary = await getFinanceReportSummary({
      programId: sp.get("programId") || undefined,
      studentId: sp.get("studentId") || undefined,
      startDate: sp.get("startDate") || undefined,
      endDate: sp.get("endDate") || undefined,
      paymentMethod: (sp.get("paymentMethod") as PaymentMethod) || undefined,
    });
    return NextResponse.json({ summary });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json({ error: "Failed to generate financial report" }, { status: 500 });
  }
}
