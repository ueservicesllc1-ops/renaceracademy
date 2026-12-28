import { NextRequest, NextResponse } from "next/server";
import { AuthorizationError, requireAuth } from "@/lib/auth/server-auth";
import { updateNotificationPreferencesSchema } from "@/lib/db/communications-models";
import {
  getNotificationPreferences,
  updateNotificationPreferences,
} from "@/lib/db/repositories/notifications.repository";
import { isValidE164Phone } from "@/lib/communications/providers";

export async function GET() {
  try {
    const user = await requireAuth();
    const preferences = await getNotificationPreferences(user.uid);
    return NextResponse.json({ preferences });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json({ error: "Failed to load preferences" }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await requireAuth();
    const parsed = updateNotificationPreferencesSchema.safeParse(
      await request.json()
    );
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid preferences" },
        { status: 400 }
      );
    }

    const phone = parsed.data.smsPhoneE164?.trim() || null;
    if (phone && !isValidE164Phone(phone)) {
      return NextResponse.json(
        { error: "SMS phone number must be valid E.164 format (e.g., +15551234567)" },
        { status: 400 }
      );
    }

    const preferences = await updateNotificationPreferences({
      userId: user.uid,
      preferences: {
        categories: parsed.data.categories,
        channels: parsed.data.channels,
        smsPhoneE164: phone,
        smsConsentGranted: parsed.data.smsConsentGranted,
        preferredLanguage: parsed.data.preferredLanguage,
      },
    });

    return NextResponse.json({ preferences });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json({ error: "Failed to update preferences" }, { status: 500 });
  }
}
