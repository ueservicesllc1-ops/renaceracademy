import { NextRequest, NextResponse } from "next/server";
import { AuthorizationError, requirePermission } from "@/lib/auth/server-auth";
import type { NotificationCategory } from "@/lib/db/communications-models";
import {
  listUserNotificationsPaginated,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/lib/db/repositories/notifications.repository";

export async function GET(request: NextRequest) {
  try {
    const user = await requirePermission("notifications:read");
    const sp = request.nextUrl.searchParams;
    const category = (sp.get("category") as NotificationCategory) || undefined;
    const status = (sp.get("status") as "unread" | "read" | "all") || "all";
    const limit = Math.min(100, Math.max(1, Number(sp.get("limit") ?? 50)));

    const data = await listUserNotificationsPaginated({
      recipientUid: user.uid,
      category,
      status,
      limit,
    });
    return NextResponse.json(data);
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json({ error: "Failed to load notifications" }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await requirePermission("notifications:read");
    const body = (await request.json()) as {
      action?: string;
      notificationId?: string;
    };

    if (body.action === "mark_all_read") {
      const updatedCount = await markAllNotificationsRead(user.uid);
      return NextResponse.json({ updatedCount });
    }

    if (body.notificationId) {
      const ok = await markNotificationRead({
        notificationId: body.notificationId,
        recipientUid: user.uid,
      });
      if (!ok) {
        return NextResponse.json({ error: "Notification not found" }, { status: 404 });
      }
      return NextResponse.json({ read: true });
    }

    return NextResponse.json({ error: "Invalid notification action" }, { status: 400 });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json({ error: "Failed to update notifications" }, { status: 500 });
  }
}
