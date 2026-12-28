import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth/server-auth";
import { assignSubstituteSchema } from "@/lib/db/academic-operations-models";
import { assignSubstituteTeacherToSession } from "@/lib/db/repositories/academic-operations.repository";
import { handleApiError } from "@/lib/api/error-response";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requirePermission("substitutes:manage");
    const { id } = await context.params;
    const parsed = assignSubstituteSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid substitute assignment" },
        { status: 400 }
      );
    }

    const assignment = await assignSubstituteTeacherToSession({
      sessionId: id,
      substituteTeacherId: parsed.data.substituteTeacherId,
      reason: parsed.data.reason,
      actorUid: user.uid,
      actorRole: user.role,
    });
    return NextResponse.json({ assignment }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to assign substitute teacher");
  }
}
