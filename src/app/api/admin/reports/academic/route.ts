import { NextRequest, NextResponse } from "next/server";
import { AuthorizationError, requirePermission } from "@/lib/auth/server-auth";
import { getAcademicReportSummary } from "@/lib/db/repositories/academic-reports.repository";

export async function GET(request: NextRequest) {
  try {
    await requirePermission("progress:read");
    const sp = request.nextUrl.searchParams;
    const summary = await getAcademicReportSummary({
      programId: sp.get("programId") || undefined,
      academicLevelId: sp.get("academicLevelId") || undefined,
      teacherId: sp.get("teacherId") || undefined,
      subjectId: sp.get("subjectId") || undefined,
      classGroupId: sp.get("classGroupId") || undefined,
    });

    return NextResponse.json({ summary });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json({ error: "Failed to generate academic report" }, { status: 500 });
  }
}
