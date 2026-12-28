import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth/server-auth";
import {
  issueCertificateSchema,
  type CertificateStatus,
  type CredentialCategory,
} from "@/lib/db/certificates-models";
import {
  issueCertificateAuthorized,
  listCertificates,
} from "@/lib/db/repositories/certificates.repository";
import { handleApiError } from "@/lib/api/error-response";

export async function GET(request: NextRequest) {
  try {
    await requirePermission("certificates:read_all");
    const sp = request.nextUrl.searchParams;
    const items = await listCertificates({
      studentId: sp.get("studentId") || undefined,
      credentialCategory:
        (sp.get("credentialCategory") as CredentialCategory | null) || undefined,
      status: (sp.get("status") as CertificateStatus | null) || undefined,
      programId: sp.get("programId") || undefined,
    });
    return NextResponse.json({ items });
  } catch (error) {
    return handleApiError(error, "Failed to load certificates");
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requirePermission("certificates:issue");
    const parsed = issueCertificateSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid certificate payload" },
        { status: 400 }
      );
    }

    const result = await issueCertificateAuthorized({
      ...parsed.data,
      actorUid: user.uid,
      actorRole: user.role,
    });
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to issue certificate");
  }
}
