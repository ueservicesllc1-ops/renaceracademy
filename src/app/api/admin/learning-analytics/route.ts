import { NextRequest, NextResponse } from "next/server";
import { AuthorizationError, requirePermission } from "@/lib/auth/server-auth";
import { getLmsAnalyticsSummary } from "@/lib/db/repositories/lms-analytics.repository";

export async function GET(request: NextRequest) {
  try {
    await requirePermission("course_analytics:read");
    const sp = request.nextUrl.searchParams;
    const summary = await getLmsAnalyticsSummary({
      programId: sp.get("programId") || undefined,
      courseId: sp.get("courseId") || undefined,
      teacherId: sp.get("teacherId") || undefined,
      studentId: sp.get("studentId") || undefined,
    });
    return NextResponse.json({ summary });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json({ error: "Failed to load LMS analytics" }, { status: 500 });
  }
}
