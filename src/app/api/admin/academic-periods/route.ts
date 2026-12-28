import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth/server-auth";
import {
  createAcademicPeriodSchema,
  updateAcademicPeriodSchema,
} from "@/lib/db/academic-models";
import {
  createAcademicPeriodAuthorized,
  listAcademicPeriods,
  updateAcademicPeriodAuthorized,
} from "@/lib/db/repositories/academic-periods.repository";
import { handleApiError } from "@/lib/api/error-response";

export async function GET() {
  try {
    await requirePermission("academic_periods:read");
    const items = await listAcademicPeriods();
    return NextResponse.json({ items });
  } catch (error) {
    return handleApiError(error, "Failed to list academic periods");
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requirePermission("academic_periods:write");
    const body = await request.json();
    const parsed = createAcademicPeriodSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid academic period payload",
          details: parsed.error.flatten().fieldErrors,
          code: "INVALID_INPUT",
        },
        { status: 400 }
      );
    }

    const period = await createAcademicPeriodAuthorized({
      actorUid: actor.uid,
      actorRole: actor.role,
      ...parsed.data,
    });
    return NextResponse.json({ period }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to create academic period");
  }
}

export async function PATCH(request: Request) {
  try {
    const actor = await requirePermission("academic_periods:write");
    const body = await request.json();
    const periodId = String(body?.periodId ?? "");
    if (!periodId) {
      return NextResponse.json(
        { error: "periodId is required", code: "INVALID_INPUT" },
        { status: 400 }
      );
    }

    const parsed = updateAcademicPeriodSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid academic period update payload",
          details: parsed.error.flatten().fieldErrors,
          code: "INVALID_INPUT",
        },
        { status: 400 }
      );
    }

    const period = await updateAcademicPeriodAuthorized({
      actorUid: actor.uid,
      actorRole: actor.role,
      periodId,
      updates: parsed.data,
    });
    return NextResponse.json({ period });
  } catch (error) {
    return handleApiError(error, "Failed to update academic period");
  }
}
