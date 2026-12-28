import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth/server-auth";
import {
  reviewMakeupRequestSchema,
  type MakeupRequestStatus,
} from "@/lib/db/academic-operations-models";
import {
  listMakeupRequests,
  reviewMakeupRequest,
} from "@/lib/db/repositories/academic-operations.repository";
import { handleApiError } from "@/lib/api/error-response";

export async function GET(request: NextRequest) {
  try {
    await requirePermission("makeups:manage");
    const status =
      (request.nextUrl.searchParams.get("status") as MakeupRequestStatus | null) ||
      undefined;
    const items = await listMakeupRequests({ status });
    return NextResponse.json({ items });
  } catch (error) {
    return handleApiError(error, "Failed to load makeup requests");
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await requirePermission("makeups:manage");
    const parsed = reviewMakeupRequestSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid makeup review" },
        { status: 400 }
      );
    }

    const item = await reviewMakeupRequest({
      ...parsed.data,
      actorUid: user.uid,
      actorRole: user.role,
    });
    return NextResponse.json({ item });
  } catch (error) {
    return handleApiError(error, "Failed to review makeup request");
  }
}
