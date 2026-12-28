import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth/server-auth";
import {
  getAcademicQualityPolicy,
  updateAcademicQualityPolicyAuthorized,
} from "@/lib/db/academic-quality.repository";
import { partialAcademicQualityPolicySchema } from "@/lib/quality/dto-projections";
import { handleApiError } from "@/lib/api/error-response";

/**
 * GET /api/admin/academic-quality/policy
 * Requires `quality:read_institutional`.
 * Returns existing policy or explicitly flagged default (`isDefault: true`) without persisting it.
 */
export async function GET() {
  try {
    await requirePermission("quality:read_institutional");
    const result = await getAcademicQualityPolicy();
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error, "Failed to load academic quality policy");
  }
}

/**
 * PATCH /api/admin/academic-quality/policy
 * Strictly requires `quality:policy:manage` (super_admin, general_director, academic_director).
 * Preserves unspecified fields transactionally, validates threshold invariants, and logs audit trail.
 */
export async function PATCH(request: NextRequest) {
  try {
    const user = await requirePermission("quality:policy:manage");
    const body = await request.json();
    const parsed = partialAcademicQualityPolicySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid academic quality policy patch" },
        { status: 400 }
      );
    }

    if (Object.keys(parsed.data).length === 0) {
      return NextResponse.json(
        { error: "At least one policy threshold must be provided" },
        { status: 400 }
      );
    }

    const policy = await updateAcademicQualityPolicyAuthorized({
      patch: parsed.data,
      actorUid: user.uid,
      actorRole: user.role,
    });

    return NextResponse.json({ policy, isDefault: false });
  } catch (error) {
    return handleApiError(error, "Failed to update academic quality policy");
  }
}
