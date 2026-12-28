import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth/server-auth";
import { updateTeacherAvailabilitySchema } from "@/lib/db/academic-operations-models";
import type { DayOfWeek } from "@/lib/db/operations-models";
import {
  getTeacherAvailability,
  saveTeacherAvailability,
} from "@/lib/db/repositories/academic-operations.repository";
import { handleApiError } from "@/lib/api/error-response";

export async function GET(request: NextRequest) {
  try {
    await requirePermission("teacher_availability:manage");
    const teacherId = request.nextUrl.searchParams.get("teacherId");
    if (!teacherId) {
      return NextResponse.json(
        { error: "teacherId query parameter is required" },
        { status: 400 }
      );
    }
    const availability = await getTeacherAvailability(teacherId);
    return NextResponse.json({ availability });
  } catch (error) {
    return handleApiError(error, "Failed to load teacher availability");
  }
}

export async function PUT(request: NextRequest) {
  try {
    const user = await requirePermission("teacher_availability:manage");
    const parsed = updateTeacherAvailabilitySchema.safeParse(
      await request.json()
    );
    if (!parsed.success || !parsed.data.teacherId) {
      return NextResponse.json(
        {
          error:
            parsed.success
              ? "teacherId is required"
              : parsed.error.issues[0]?.message ?? "Invalid availability payload",
        },
        { status: 400 }
      );
    }

    const availability = await saveTeacherAvailability({
      teacherId: parsed.data.teacherId,
      timeZone: parsed.data.timeZone,
      weeklySlots: parsed.data.weeklySlots.map((s) => ({
        dayOfWeek: s.dayOfWeek as DayOfWeek,
        startTime: s.startTime,
        endTime: s.endTime,
      })),
      blockedDates: parsed.data.blockedDates,
      actorUid: user.uid,
      actorRole: user.role,
    });

    return NextResponse.json({ availability });
  } catch (error) {
    return handleApiError(error, "Failed to save teacher availability");
  }
}
