import { NextRequest, NextResponse } from "next/server";
import { AuthorizationError, requirePermission } from "@/lib/auth/server-auth";
import {
  isVerifiedGuardianForStudent,
  listStudentAdmissionDocuments,
} from "@/lib/db/repositories/admissions-lifecycle.repository";
import {
  buildStudentOfficialTranscript,
  listCertificates,
} from "@/lib/db/repositories/certificates.repository";
import { handleApiError } from "@/lib/api/error-response";

/**
 * GET /api/parent/children/[studentId]/documents
 * Strictly enforces verified guardian relationship (matching email alone never grants access).
 * Returns linked child's certificates, official sanitized transcript, and safe document metadata (no B2 storageKey).
 */
export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ studentId: string }> }
) {
  try {
    const user = await requirePermission("certificates:read_linked");
    if (user.role !== "parent") {
      throw new AuthorizationError("Parent/guardian role required", 403);
    }

    const { studentId } = await context.params;
    const verified = await isVerifiedGuardianForStudent(user.uid, studentId);
    if (!verified) {
      throw new AuthorizationError(
        "Access denied: an administratively verified guardian relationship is required",
        403
      );
    }

    const [certificates, transcript, rawDocs] = await Promise.all([
      listCertificates({ studentId }),
      buildStudentOfficialTranscript(studentId),
      listStudentAdmissionDocuments(studentId, null),
    ]);

    const safeCertificates = certificates.map((c) => ({
      id: c.id,
      certificateNumber: c.certificateNumber,
      verificationCode: c.verificationCode,
      credentialCategory: c.credentialCategory,
      status: c.status,
      snapshot: c.snapshot,
      issuedAt: c.issuedAt,
      revokedAt: c.status === "revoked" ? c.revokedAt : null,
    }));

    const safeDocuments = rawDocs.map(({ storageKey: _k, ...rest }) => {
      void _k;
      return rest;
    });

    return NextResponse.json({
      certificates: safeCertificates,
      transcript,
      documents: safeDocuments,
    });
  } catch (error) {
    return handleApiError(error, "Failed to load child documents");
  }
}
