import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth/server-auth";
import {
  assignStudentToClassSchema,
  removeOrTransferStudentSchema,
} from "@/lib/db/operations-models";
import {
  assignStudentToClassAuthorized,
  removeOrTransferStudentAuthorized,
} from "@/lib/db/repositories/classes.repository";
import { handleApiError } from "@/lib/api/error-response";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requirePermission("classes:write");
    const { id } = await context.params;
    const body = await request.json();
    const parsed = assignStudentToClassSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid student assignment payload",
          details: parsed.error.flatten().fieldErrors,
          code: "INVALID_INPUT",
        },
        { status: 400 }
      );
    }

    const assignment = await assignStudentToClassAuthorized({
      actorUid: actor.uid,
      actorRole: actor.role,
      classGroupId: id,
      studentId: parsed.data.studentId,
      enrollmentId: parsed.data.enrollmentId,
    });
    return NextResponse.json({ assignment }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to assign student to class");
  }
}

export async function PATCH(request: Request) {
  try {
    const actor = await requirePermission("classes:write");
    const body = await request.json();
    const parsed = removeOrTransferStudentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid removal/transfer payload",
          details: parsed.error.flatten().fieldErrors,
          code: "INVALID_INPUT",
        },
        { status: 400 }
      );
    }

    const result = await removeOrTransferStudentAuthorized({
      actorUid: actor.uid,
      actorRole: actor.role,
      ...parsed.data,
    });
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error, "Failed to update class assignment");
  }
}
