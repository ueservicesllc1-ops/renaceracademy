import { NextRequest, NextResponse } from "next/server";
import {
  AuthorizationError,
  checkUserPermission,
  requirePermission,
} from "@/lib/auth/server-auth";
import {
  createAnnouncementSchema,
  updateAnnouncementStatusSchema,
} from "@/lib/db/communications-models";
import {
  createAnnouncement,
  listAnnouncements,
  updateAnnouncementStatus,
} from "@/lib/db/repositories/communications.repository";

export async function GET() {
  try {
    await requirePermission("announcements:manage");
    const items = await listAnnouncements();
    return NextResponse.json({ items });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json({ error: "Failed to load announcements" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requirePermission("announcements:manage");
    const parsed = createAnnouncementSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid announcement" },
        { status: 400 }
      );
    }

    if (
      parsed.data.status === "published" &&
      !checkUserPermission(user, "announcements:publish")
    ) {
      return NextResponse.json(
        { error: "Missing required permission: announcements:publish" },
        { status: 403 }
      );
    }

    const item = await createAnnouncement({
      actorUid: user.uid,
      actorRole: user.role,
      input: {
        titleEs: parsed.data.titleEs,
        titleEn: parsed.data.titleEn,
        bodyEs: parsed.data.bodyEs,
        bodyEn: parsed.data.bodyEn,
        category: parsed.data.category,
        important: parsed.data.important,
        status: parsed.data.status,
        targetRoles: parsed.data.targetRoles,
        targetProgramIds: parsed.data.targetProgramIds,
        targetAcademicPeriodIds: parsed.data.targetAcademicPeriodIds,
        targetClassGroupIds: parsed.data.targetClassGroupIds,
        scheduledFor: parsed.data.scheduledFor ?? null,
        expiresAt: parsed.data.expiresAt ?? null,
      },
    });

    return NextResponse.json({ item }, { status: 201 });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to create announcement" },
      { status: 400 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await requirePermission("announcements:manage");
    const parsed = updateAnnouncementStatusSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid update" },
        { status: 400 }
      );
    }

    if (
      parsed.data.status === "published" &&
      !checkUserPermission(user, "announcements:publish")
    ) {
      return NextResponse.json(
        { error: "Missing required permission: announcements:publish" },
        { status: 403 }
      );
    }

    const item = await updateAnnouncementStatus({
      announcementId: parsed.data.announcementId,
      status: parsed.data.status,
      scheduledFor: parsed.data.scheduledFor,
      expiresAt: parsed.data.expiresAt,
      actorUid: user.uid,
      actorRole: user.role,
    });

    return NextResponse.json({ item });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to update announcement" },
      { status: 400 }
    );
  }
}
