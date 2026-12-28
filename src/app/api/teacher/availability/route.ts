import { NextRequest, NextResponse } from "next/server";
import { requireRoles } from "@/lib/auth/server-auth";
import { updateTeacherAvailabilitySchema } from "@/lib/db/academic-operations-models";
import type { DayOfWeek } from "@/lib/db/operations-models";
import {
  getTeacherAvailability,
  saveTeacherAvailability,
} from "@/lib/db/repositories/academic-operations.repository";
import { handleApiError } from "@/lib/api/error-response";

export async function GET() {
  try {
    const user = await requireRoles(["teacher", "super_admin"]);
    const availability = await getTeacherAvailability(user.uid);
    return NextResponse.json({ availability });
  } catch (error) {
    return handleApiError(error, "Failed to load your availability");
  }
}

export async function PUT(request: NextRequest) {
  try {
    const user = await requireRoles(["teacher", "super_admin"]);
    const parsed = updateTeacherAvailabilitySchema.safeParse(
      await request.json()
    );
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid availability" },
        { status: 400 }
      );
    }

    const availability = await saveTeacherAvailability({
      teacherId: user.uid,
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
    return handleApiError(error, "Failed to save your availability");
  }
}
