import { NextRequest, NextResponse } from "next/server";
import { getServerCronSecret } from "@/lib/env";
import { verifyBearerCronSecret } from "@/lib/finance/providers";
import { runScheduledAnnouncementPublication } from "@/lib/communications/announcement-scheduler";

/**
 * Scheduled Institutional Announcement Publication Endpoint (Vercel Cron compatible).
 * Authenticated strictly via `Authorization: Bearer <CRON_SECRET>`.
 */
export async function POST(request: NextRequest) {
  const cron = getServerCronSecret();
  if (!cron.configured || !cron.secret) {
    return NextResponse.json(
      { error: "CRON_SECRET is not configured in server environment" },
      { status: 503 }
    );
  }

  if (!verifyBearerCronSecret(request.headers.get("authorization"), cron.secret)) {
    return NextResponse.json({ error: "Unauthorized scheduler request" }, { status: 401 });
  }

  try {
    const summary = await runScheduledAnnouncementPublication();
    return NextResponse.json({ summary });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Announcement publication scheduler failed",
      },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  return POST(request);
}
