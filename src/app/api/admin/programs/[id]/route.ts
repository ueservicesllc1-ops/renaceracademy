import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth/server-auth";
import { updateProgramSchema } from "@/lib/db/models";
import {
  getProgramById,
  updateProgramAuthorized,
} from "@/lib/db/repositories/catalog.repository";
import { handleApiError } from "@/lib/api/error-response";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requirePermission("programs:read");
    const { id } = await context.params;
    const program = await getProgramById(id);
    if (!program) {
      return NextResponse.json(
        { error: "Program not found", code: "PROGRAM_NOT_FOUND" },
        { status: 404 }
      );
    }
    return NextResponse.json({ program });
  } catch (error) {
    return handleApiError(error, "Failed to load program");
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requirePermission("programs:write");
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateProgramSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid program update payload",
          details: parsed.error.flatten().fieldErrors,
          code: "INVALID_INPUT",
        },
        { status: 400 }
      );
    }

    const program = await updateProgramAuthorized({
      actorUid: actor.uid,
      actorRole: actor.role,
      programId: id,
      updates: parsed.data,
    });

    return NextResponse.json({ program });
  } catch (error) {
    return handleApiError(error, "Failed to update program");
  }
}
