import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth/server-auth";
import {
  CREDENTIAL_CATEGORIES,
  type CredentialCategory,
} from "@/lib/db/certificates-models";
import type { AcademicLevelId } from "@/lib/db/models";
import { checkStudentCredentialEligibility } from "@/lib/db/repositories/certificates.repository";
import { handleApiError } from "@/lib/api/error-response";

export async function GET(request: NextRequest) {
  try {
    await requirePermission("certificates:read_all");
    const sp = request.nextUrl.searchParams;
    const studentId = sp.get("studentId")?.trim();
    const category = sp.get("credentialCategory") as CredentialCategory | null;

    if (!studentId || !category || !CREDENTIAL_CATEGORIES.includes(category)) {
      return NextResponse.json(
        { error: "Valid studentId and credentialCategory are required" },
        { status: 400 }
      );
    }

    const result = await checkStudentCredentialEligibility({
      studentId,
      credentialCategory: category,
      programId: sp.get("programId") || null,
      academicLevelId: (sp.get("academicLevelId") as AcademicLevelId | null) || null,
      courseId: sp.get("courseId") || null,
    });
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error, "Failed to evaluate eligibility");
  }
}
