import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth/server-auth";
import { updateSubjectSchema } from "@/lib/db/academic-models";
import {
  getSubjectById,
  updateSubjectAuthorized,
} from "@/lib/db/repositories/subjects.repository";
import { handleApiError } from "@/lib/api/error-response";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requirePermission("subjects:read");
    const { id } = await context.params;
    const subject = await getSubjectById(id);
    if (!subject) {
      return NextResponse.json(
        { error: "Subject not found", code: "SUBJECT_NOT_FOUND" },
        { status: 404 }
      );
    }
    return NextResponse.json({ subject });
  } catch (error) {
    return handleApiError(error, "Failed to load subject");
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requirePermission("subjects:write");
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateSubjectSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid subject update payload",
          details: parsed.error.flatten().fieldErrors,
          code: "INVALID_INPUT",
        },
        { status: 400 }
      );
    }

    const subject = await updateSubjectAuthorized({
      actorUid: actor.uid,
      actorRole: actor.role,
      subjectId: id,
      updates: parsed.data,
    });
    return NextResponse.json({ subject });
  } catch (error) {
    return handleApiError(error, "Failed to update subject");
  }
}
