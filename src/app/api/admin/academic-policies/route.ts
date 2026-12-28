import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth/server-auth";
import { updateAcademicPolicySchema } from "@/lib/db/academic-operations-models";
import {
  getAcademicPolicy,
  updateAcademicPolicy,
} from "@/lib/db/repositories/academic-operations.repository";
import { handleApiError } from "@/lib/api/error-response";

export async function GET() {
  try {
    await requirePermission("academic_policies:read");
    const policy = await getAcademicPolicy();
    return NextResponse.json({ policy });
  } catch (error) {
    return handleApiError(error, "Failed to load academic policies");
  }
}

export async function PUT(request: NextRequest) {
  try {
    const user = await requirePermission("academic_policies:manage");
    const parsed = updateAcademicPolicySchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid academic policy" },
        { status: 400 }
      );
    }

    const policy = await updateAcademicPolicy({
      actorUid: user.uid,
      actorRole: user.role,
      policy: parsed.data,
    });
    return NextResponse.json({ policy });
  } catch (error) {
    return handleApiError(error, "Failed to save academic policies");
  }
}
