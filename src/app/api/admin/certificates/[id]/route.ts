import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth/server-auth";
import { revokeOrReissueCertificateSchema } from "@/lib/db/certificates-models";
import {
  getCertificateById,
  revokeOrReissueCertificateAuthorized,
} from "@/lib/db/repositories/certificates.repository";
import { verifySnapshotIntegrityHash } from "@/lib/certificates/certificates-engine";
import { handleApiError } from "@/lib/api/error-response";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requirePermission("certificates:read_all");
    const { id } = await context.params;
    const certificate = await getCertificateById(id);
    if (!certificate) {
      return NextResponse.json({ error: "Certificate not found" }, { status: 404 });
    }
    const integrityVerified = verifySnapshotIntegrityHash(
      certificate.snapshot,
      certificate.integrityHash
    );
    return NextResponse.json({ certificate, integrityVerified });
  } catch (error) {
    return handleApiError(error, "Failed to load certificate");
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requirePermission("certificates:revoke");
    const { id } = await context.params;
    const parsed = revokeOrReissueCertificateSchema.safeParse(
      await request.json()
    );
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid action payload" },
        { status: 400 }
      );
    }

    const result = await revokeOrReissueCertificateAuthorized({
      certificateId: id,
      action: parsed.data.action,
      reason: parsed.data.reason,
      actorUid: user.uid,
      actorRole: user.role,
    });
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error, "Failed to update certificate");
  }
}
