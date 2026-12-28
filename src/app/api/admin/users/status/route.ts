import { NextResponse } from "next/server";
import {
  AuthorizationError,
  requirePermission,
} from "@/lib/auth/server-auth";
import { accountStatusUpdateSchema } from "@/lib/db/models";
import { updateUserStatusAuthorized } from "@/lib/db/repositories/users.repository";

export async function POST(request: Request) {
  try {
    const actor = await requirePermission("users:suspend");
    const body = await request.json();
    const parsed = accountStatusUpdateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid account status payload",
          details: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const updated = await updateUserStatusAuthorized({
      actorUid: actor.uid,
      actorRole: actor.role,
      targetUid: parsed.data.targetUid,
      newStatus: parsed.data.newStatus,
    });

    return NextResponse.json({ user: updated });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.statusCode }
      );
    }
    const message =
      error instanceof Error ? error.message : "Status update failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
