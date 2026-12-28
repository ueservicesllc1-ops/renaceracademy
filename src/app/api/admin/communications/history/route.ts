import { NextResponse } from "next/server";
import { AuthorizationError, requirePermission } from "@/lib/auth/server-auth";
import { getServerEmailEnv, getServerSmsEnv } from "@/lib/env";
import {
  listNotificationDeliveryEvents,
  listNotificationJobs,
} from "@/lib/db/repositories/notifications.repository";

export async function GET() {
  try {
    await requirePermission("notifications:manage");
    const [deliveryEvents, jobs] = await Promise.all([
      listNotificationDeliveryEvents(100),
      listNotificationJobs(100),
    ]);
    const email = getServerEmailEnv();
    const sms = getServerSmsEnv();

    return NextResponse.json({
      deliveryEvents,
      jobs,
      providers: {
        email: { configured: email.configured, missing: email.missing },
        sms: { enabled: sms.enabled, configured: sms.configured, missing: sms.missing },
      },
    });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json({ error: "Failed to load delivery history" }, { status: 500 });
  }
}
