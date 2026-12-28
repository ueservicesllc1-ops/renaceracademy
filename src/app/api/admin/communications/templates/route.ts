import { NextRequest, NextResponse } from "next/server";
import { AuthorizationError, requirePermission } from "@/lib/auth/server-auth";
import { saveNotificationTemplateSchema } from "@/lib/db/communications-models";
import {
  listNotificationTemplates,
  saveNotificationTemplate,
} from "@/lib/db/repositories/communications.repository";

export async function GET() {
  try {
    await requirePermission("notification_templates:manage");
    const items = await listNotificationTemplates();
    return NextResponse.json({ items });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json({ error: "Failed to load templates" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requirePermission("notification_templates:manage");
    const parsed = saveNotificationTemplateSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid template payload" },
        { status: 400 }
      );
    }

    const item = await saveNotificationTemplate({
      actorUid: user.uid,
      actorRole: user.role,
      input: parsed.data,
    });

    return NextResponse.json({ item }, { status: 201 });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to save template" },
      { status: 400 }
    );
  }
}
