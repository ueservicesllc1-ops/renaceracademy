import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth/server-auth";
import {
  generateSessionsSchema,
  updateClassSessionSchema,
  type ClassSessionStatus,
} from "@/lib/db/operations-models";
import {
  generateSessionsForScheduleAuthorized,
  listClassSessions,
  updateClassSessionAuthorized,
} from "@/lib/db/repositories/sessions.repository";
import { handleApiError } from "@/lib/api/error-response";

export async function GET(request: Request) {
  try {
    await requirePermission("sessions:read");
    const { searchParams } = new URL(request.url);
    const result = await listClassSessions({
      classGroupId: searchParams.get("classGroupId") || undefined,
      teacherId: searchParams.get("teacherId") || undefined,
      status: (searchParams.get("status") as ClassSessionStatus) || undefined,
      dateFrom: searchParams.get("dateFrom") || undefined,
      dateTo: searchParams.get("dateTo") || undefined,
      limit: Number(searchParams.get("limit") || "30"),
      startAfterId: searchParams.get("cursor") || undefined,
    });
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error, "Failed to list class sessions");
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requirePermission("sessions:write");
    const body = await request.json();
    const parsed = generateSessionsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid session generation payload",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const result = await generateSessionsForScheduleAuthorized({
      actorUid: actor.uid,
      actorRole: actor.role,
      ...parsed.data,
    });
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to generate sessions");
  }
}

export async function PATCH(request: Request) {
  try {
    const actor = await requirePermission("sessions:write");
    const body = await request.json();
    const sessionId = String(body?.sessionId ?? "");
    if (!sessionId) {
      return NextResponse.json(
        { error: "sessionId is required" },
        { status: 400 }
      );
    }
    const parsed = updateClassSessionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid session update payload",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const session = await updateClassSessionAuthorized({
      actorUid: actor.uid,
      actorRole: actor.role,
      sessionId,
      updates: parsed.data,
    });
    return NextResponse.json({ session });
  } catch (error) {
    return handleApiError(error, "Failed to update class session");
  }
}
