import { NextRequest, NextResponse } from "next/server";
import { AuthorizationError, requirePermission } from "@/lib/auth/server-auth";
import type { ApplicationStatus } from "@/lib/db/admissions-lifecycle-models";
import { listApplications } from "@/lib/db/repositories/admissions-lifecycle.repository";
import { computeAdmissionsMetrics } from "@/lib/admissions/lifecycle-engine";

export async function GET(request: NextRequest) {
  try {
    await requirePermission("admissions:read");
    const sp = request.nextUrl.searchParams;
    const items = await listApplications({
      status: (sp.get("status") as ApplicationStatus) || undefined,
      programId: sp.get("programId") || undefined,
    });
    const metrics = computeAdmissionsMetrics(items);
    return NextResponse.json({ items, metrics });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json({ error: "Failed to load applications" }, { status: 500 });
  }
}
