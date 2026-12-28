import { NextRequest, NextResponse } from "next/server";
import { AuthorizationError, requirePermission } from "@/lib/auth/server-auth";
import { listAllStudentOnboarding } from "@/lib/db/repositories/admissions-lifecycle.repository";

export async function GET(request: NextRequest) {
  try {
    await requirePermission("onboarding:manage");
    const sp = request.nextUrl.searchParams;
    const incompleteOnly = sp.get("incompleteOnly") === "true";
    const programId = sp.get("programId") || undefined;
    const academicPeriodId = sp.get("academicPeriodId") || undefined;

    const items = await listAllStudentOnboarding({
      incompleteOnly,
      programId,
      academicPeriodId,
    });

    return NextResponse.json({ items });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.statusCode }
      );
    }
    return NextResponse.json(
      { error: "Failed to load onboarding directory" },
      { status: 500 }
    );
  }
}
