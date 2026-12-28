import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth/server-auth";
import { buildInstitutionalAcademicQualityOverview } from "@/lib/db/academic-quality.repository";
import { handleApiError } from "@/lib/api/error-response";

/**
 * GET /api/admin/academic-quality/overview
 * Strictly restricted to academic leadership with `quality:read_institutional`.
 * Computes institutional academic quality metrics strictly from real stored records.
 */
export async function GET(request: NextRequest) {
  try {
    await requirePermission("quality:read_institutional");
    const sp = request.nextUrl.searchParams;

    const overview = await buildInstitutionalAcademicQualityOverview({
      programId: sp.get("programId") || undefined,
      academicLevelId: sp.get("academicLevelId") || undefined,
      academicPeriodId: sp.get("academicPeriodId") || undefined,
    });

    return NextResponse.json({ overview });
  } catch (error) {
    return handleApiError(
      error,
      "Failed to load institutional academic quality overview"
    );
  }
}
