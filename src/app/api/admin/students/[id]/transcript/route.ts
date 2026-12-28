import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth/server-auth";
import { buildStudentOfficialTranscript } from "@/lib/db/repositories/certificates.repository";
import { handleApiError } from "@/lib/api/error-response";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requirePermission("transcripts:read_all");
    const { id } = await context.params;
    const transcript = await buildStudentOfficialTranscript(id);
    return NextResponse.json({ transcript });
  } catch (error) {
    return handleApiError(error, "Failed to generate student transcript");
  }
}
