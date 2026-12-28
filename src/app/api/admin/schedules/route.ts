import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth/server-auth";
import type { Modality } from "@/lib/db/models";
import {
  createScheduleSchema,
  type DayOfWeek,
  type ScheduleDocument,
} from "@/lib/db/operations-models";
import {
  cancelScheduleAuthorized,
  createScheduleAuthorized,
  listSchedules,
} from "@/lib/db/repositories/schedules.repository";
import { handleApiError } from "@/lib/api/error-response";

export async function GET(request: Request) {
  try {
    await requirePermission("schedules:read");
    const { searchParams } = new URL(request.url);
    const items = await listSchedules({
      teacherId: searchParams.get("teacherId") || undefined,
      programId: searchParams.get("programId") || undefined,
      classroomId: searchParams.get("classroomId") || undefined,
      modality: (searchParams.get("modality") as Modality) || undefined,
      status:
        (searchParams.get("status") as ScheduleDocument["status"]) || undefined,
    });
    return NextResponse.json({ items });
  } catch (error) {
    return handleApiError(error, "Failed to list schedules");
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requirePermission("schedules:write");
    const body = await request.json();
    const parsed = createScheduleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid schedule payload",
          details: parsed.error.flatten().fieldErrors,
          code: "INVALID_INPUT",
        },
        { status: 400 }
      );
    }

    const schedule = await createScheduleAuthorized({
      actorUid: actor.uid,
      actorRole: actor.role,
      ...parsed.data,
      dayOfWeek: parsed.data.dayOfWeek as DayOfWeek,
    });
    return NextResponse.json({ schedule }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to create schedule");
  }
}

export async function PATCH(request: Request) {
  try {
    const actor = await requirePermission("schedules:write");
    const body = await request.json();
    const scheduleId = String(body?.scheduleId ?? "");
    if (!scheduleId) {
      return NextResponse.json(
        { error: "scheduleId is required" },
        { status: 400 }
      );
    }
    const schedule = await cancelScheduleAuthorized({
      actorUid: actor.uid,
      actorRole: actor.role,
      scheduleId,
    });
    return NextResponse.json({ schedule });
  } catch (error) {
    return handleApiError(error, "Failed to cancel schedule");
  }
}
