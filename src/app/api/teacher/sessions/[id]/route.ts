import { NextResponse } from "next/server";
import { requireRoles } from "@/lib/auth/server-auth";
import { updateClassSessionSchema } from "@/lib/db/operations-models";
import {
  getClassSessionById,
  updateClassSessionAuthorized,
} from "@/lib/db/repositories/sessions.repository";
import { handleApiError } from "@/lib/api/error-response";

/**
 * Teachers may update delivery notes, covered content, practice notes, and
 * completion status ONLY on sessions assigned to them.
 */
export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireRoles(["teacher", "super_admin"]);
    const { id } = await context.params;
    const existing = await getClassSessionById(id);

    if (!existing) {
      return NextResponse.json(
        { error: "Class session not found" },
        { status: 404 }
      );
    }
    if (user.role === "teacher" && existing.teacherId !== user.uid) {
      return NextResponse.json(
        { error: "You are not assigned to this class session." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const parsed = updateClassSessionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid session delivery update",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    // Restrict teacher edits strictly to session delivery fields
    const allowedUpdates =
      user.role === "teacher"
        ? {
            deliveryStatus: parsed.data.deliveryStatus,
            contentCovered: parsed.data.contentCovered,
            recommendedPractice: parsed.data.recommendedPractice,
            teacherNotes: parsed.data.teacherNotes,
          }
        : parsed.data;

    const session = await updateClassSessionAuthorized({
      actorUid: user.uid,
      actorRole: user.role,
      sessionId: id,
      updates: allowedUpdates,
    });
    return NextResponse.json({ session });
  } catch (error) {
    return handleApiError(error, "Failed to update session notes");
  }
}
