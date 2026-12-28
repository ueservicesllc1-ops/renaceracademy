import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth/server-auth";
import { updateCertificatePolicySchema } from "@/lib/db/certificates-models";
import {
  getCertificatePolicy,
  updateCertificatePolicy,
} from "@/lib/db/repositories/certificates.repository";
import { handleApiError } from "@/lib/api/error-response";

export async function GET() {
  try {
    await requirePermission("certificates:read_all");
    const policy = await getCertificatePolicy();
    return NextResponse.json({ policy });
  } catch (error) {
    return handleApiError(error, "Failed to load certificate policy");
  }
}

export async function PUT(request: NextRequest) {
  try {
    const user = await requirePermission("certificates:issue");
    const parsed = updateCertificatePolicySchema.safeParse(
      await request.json()
    );
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid certificate policy" },
        { status: 400 }
      );
    }

    const policy = await updateCertificatePolicy({
      actorUid: user.uid,
      actorRole: user.role,
      policy: parsed.data,
    });
    return NextResponse.json({ policy });
  } catch (error) {
    return handleApiError(error, "Failed to save certificate policy");
  }
}
