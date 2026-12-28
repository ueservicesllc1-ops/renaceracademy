import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth/server-auth";
import { getAcademicOperationsReport } from "@/lib/db/repositories/academic-operations.repository";
import { handleApiError } from "@/lib/api/error-response";

export async function GET(request: NextRequest) {
  try {
    await requirePermission("academic_operations:reports");
    const academicPeriodId =
      request.nextUrl.searchParams.get("academicPeriodId") || undefined;
    const data = await getAcademicOperationsReport({ academicPeriodId });
    return NextResponse.json(data);
  } catch (error) {
    return handleApiError(error, "Failed to load academic operations report");
  }
}
