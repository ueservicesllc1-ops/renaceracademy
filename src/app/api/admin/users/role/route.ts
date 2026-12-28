import { NextResponse } from "next/server";
import {
  AuthorizationError,
  requirePermission,
} from "@/lib/auth/server-auth";
import { roleUpdateSchema } from "@/lib/db/models";
import { updateUserRoleAuthorized } from "@/lib/db/repositories/users.repository";

export async function POST(request: Request) {
  try {
    const actor = await requirePermission("users:manage_privileged_roles");
    const body = await request.json();
    const parsed = roleUpdateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid role update payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const updated = await updateUserRoleAuthorized({
      actorUid: actor.uid,
      actorRole: actor.role,
      targetUid: parsed.data.targetUid,
      newRole: parsed.data.newRole,
    });

    return NextResponse.json({ user: updated });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.statusCode }
      );
    }
    const message = error instanceof Error ? error.message : "Role update failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
