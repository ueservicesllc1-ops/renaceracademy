import { NextRequest, NextResponse } from "next/server";
import { requireRoles } from "@/lib/auth/server-auth";
import { teacherPracticeFeedbackSchema } from "@/lib/db/academic-operations-models";
import {
  addTeacherPracticeFeedback,
  listPracticeLogs,
} from "@/lib/db/repositories/academic-operations.repository";
import { listClassGroups } from "@/lib/db/repositories/classes.repository";
import { handleApiError } from "@/lib/api/error-response";

export async function GET() {
  try {
    const user = await requireRoles(["teacher", "super_admin"]);
    const classes = await listClassGroups(
      user.role === "super_admin" ? undefined : { teacherId: user.uid }
    );
    const classIds = new Set(classes.map((c) => c.id));
    const allLogs = await listPracticeLogs();
    const items =
      user.role === "super_admin"
        ? allLogs
        : allLogs.filter((l) => classIds.has(l.classGroupId));
    return NextResponse.json({ items });
  } catch (error) {
    return handleApiError(error, "Failed to load student practice logs");
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await requireRoles(["teacher", "super_admin"]);
    const parsed = teacherPracticeFeedbackSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid feedback" },
        { status: 400 }
      );
    }

    const item = await addTeacherPracticeFeedback({
      logId: parsed.data.logId,
      teacherFeedback: parsed.data.teacherFeedback,
      teacherUid: user.uid,
    });
    return NextResponse.json({ item });
  } catch (error) {
    return handleApiError(error, "Failed to save practice feedback");
  }
}
