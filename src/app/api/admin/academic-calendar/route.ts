import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth/server-auth";
import {
  createCalendarEventSchema,
  updateCalendarEventSchema,
} from "@/lib/db/academic-operations-models";
import {
  createCalendarEvent,
  listCalendarEvents,
  updateCalendarEvent,
} from "@/lib/db/repositories/academic-operations.repository";
import { handleApiError } from "@/lib/api/error-response";

export async function GET(request: NextRequest) {
  try {
    await requirePermission("calendar:read");
    const sp = request.nextUrl.searchParams;
    const academicPeriodId = sp.get("academicPeriodId") || undefined;
    const activeOnly = sp.get("activeOnly") === "true";
    const items = await listCalendarEvents({ academicPeriodId, activeOnly });
    return NextResponse.json({ items });
  } catch (error) {
    return handleApiError(error, "Failed to load academic calendar");
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requirePermission("calendar:manage");
    const parsed = createCalendarEventSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid calendar event" },
        { status: 400 }
      );
    }

    const item = await createCalendarEvent({
      ...parsed.data,
      actorUid: user.uid,
      actorRole: user.role,
    });
    return NextResponse.json({ item }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to create calendar event");
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await requirePermission("calendar:manage");
    const parsed = updateCalendarEventSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid calendar update" },
        { status: 400 }
      );
    }

    const item = await updateCalendarEvent({
      ...parsed.data,
      actorUid: user.uid,
      actorRole: user.role,
    });
    return NextResponse.json({ item });
  } catch (error) {
    return handleApiError(error, "Failed to update calendar event");
  }
}
