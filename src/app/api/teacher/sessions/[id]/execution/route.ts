import { NextRequest, NextResponse } from "next/server";
import {
  AuthorizationError,
  checkUserPermission,
  requireAuth,
} from "@/lib/auth/server-auth";
import { recordSessionExecutionSchema } from "@/lib/db/academic-operations-models";
import { recordClassSessionExecution } from "@/lib/db/repositories/academic-operations.repository";
import { getClassSessionById } from "@/lib/db/repositories/sessions.repository";
import { handleApiError } from "@/lib/api/error-response";

/**
 * POST /api/teacher/sessions/[id]/execution
 * Records authoritative class execution outcome (completed or cancelled),
 * lesson content, homework, recommended practice, and individual student observations.
 */
export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth();
    const { id } = await context.params;
    const session = await getClassSessionById(id);
    if (!session) {
      return NextResponse.json({ error: "Session not found" }, { status: 404 });
    }

    const isAdmin = checkUserPermission(user, "sessions:write") && user.role !== "teacher";
    const isAssignedTeacher =
      user.role === "teacher" &&
      (session.teacherId === user.uid || session.substituteTeacherId === user.uid);

    if (!isAdmin && !isAssignedTeacher) {
      throw new AuthorizationError(
        "Only the assigned primary/substitute teacher or authorized academic staff may record session execution",
        403
      );
    }

    const parsed = recordSessionExecutionSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid execution record" },
        { status: 400 }
      );
    }

    const updated = await recordClassSessionExecution({
      sessionId: id,
      ...parsed.data,
      actorUid: user.uid,
      actorRole: user.role,
    });

    return NextResponse.json({ session: updated });
  } catch (error) {
    return handleApiError(error, "Failed to record session execution");
  }
}
