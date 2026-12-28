import { NextResponse } from "next/server";
import { AuthorizationError, requirePermission } from "@/lib/auth/server-auth";
import { getStudentByUserId } from "@/lib/db/repositories/students.repository";
import { listCertificates } from "@/lib/db/repositories/certificates.repository";
import { handleApiError } from "@/lib/api/error-response";

export async function GET() {
  try {
    const user = await requirePermission("certificates:read_self");
    if (user.role !== "student") {
      throw new AuthorizationError("Student role required", 403);
    }
    const student = await getStudentByUserId(user.uid);
    if (!student) return NextResponse.json({ items: [] });

    const all = await listCertificates({ studentId: student.id });
    // Strip internal revocation reasons/override reasons from student-facing payload
    const items = all.map((c) => ({
      id: c.id,
      certificateNumber: c.certificateNumber,
      verificationCode: c.verificationCode,
      credentialCategory: c.credentialCategory,
      status: c.status,
      snapshot: c.snapshot,
      issuedAt: c.issuedAt,
      revokedAt: c.status === "revoked" ? c.revokedAt : null,
    }));
    return NextResponse.json({ items });
  } catch (error) {
    return handleApiError(error, "Failed to load your certificates");
  }
}
