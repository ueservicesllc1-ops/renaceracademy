import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth/server-auth";
import {
  updateAdmissionStatusSchema,
  type AdmissionStatus,
} from "@/lib/db/models";
import {
  listAdmissions,
  updateAdmissionStatusAuthorized,
} from "@/lib/db/repositories/admissions.repository";
import { handleApiError } from "@/lib/api/error-response";

export async function GET(request: Request) {
  try {
    await requirePermission("admissions:read");
    const { searchParams } = new URL(request.url);
    const result = await listAdmissions({
      status: (searchParams.get("status") as AdmissionStatus) || undefined,
      limit: Number(searchParams.get("limit") || "20"),
      startAfterId: searchParams.get("cursor") || undefined,
    });
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error, "Failed to list admissions");
  }
}

export async function PATCH(request: Request) {
  try {
    const actor = await requirePermission("admissions:write");
    const body = await request.json();
    const admissionId = String(body?.admissionId ?? "");
    if (!admissionId) {
      return NextResponse.json(
        { error: "admissionId is required", code: "INVALID_INPUT" },
        { status: 400 }
      );
    }

    const parsed = updateAdmissionStatusSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid admission review payload",
          details: parsed.error.flatten().fieldErrors,
          code: "INVALID_INPUT",
        },
        { status: 400 }
      );
    }

    const admission = await updateAdmissionStatusAuthorized({
      actorUid: actor.uid,
      actorRole: actor.role,
      admissionId,
      status: parsed.data.status,
      reviewNotes: parsed.data.reviewNotes,
    });

    return NextResponse.json({ admission });
  } catch (error) {
    return handleApiError(error, "Failed to update admission status");
  }
}
