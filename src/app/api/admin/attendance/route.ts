import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth/server-auth";
import {
  recordAttendanceSchema,
  type AttendanceStatus,
} from "@/lib/db/operations-models";
import {
  listAttendance,
  recordAttendanceAuthorized,
} from "@/lib/db/repositories/attendance.repository";
import { handleApiError } from "@/lib/api/error-response";

export async function GET(request: Request) {
  try {
    await requirePermission("attendance:read");
    const { searchParams } = new URL(request.url);
    const items = await listAttendance({
      sessionId: searchParams.get("sessionId") || undefined,
      classGroupId: searchParams.get("classGroupId") || undefined,
      studentId: searchParams.get("studentId") || undefined,
      teacherId: searchParams.get("teacherId") || undefined,
      programId: searchParams.get("programId") || undefined,
      status: (searchParams.get("status") as AttendanceStatus) || undefined,
      dateFrom: searchParams.get("dateFrom") || undefined,
      dateTo: searchParams.get("dateTo") || undefined,
    });
    return NextResponse.json({ items });
  } catch (error) {
    return handleApiError(error, "Failed to list attendance");
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requirePermission("attendance:write");
    const body = await request.json();
    const parsed = recordAttendanceSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid attendance payload",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const result = await recordAttendanceAuthorized({
      actorUid: actor.uid,
      actorRole: actor.role,
      ...parsed.data,
    });
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error, "Failed to record attendance");
  }
}
