import { NextRequest, NextResponse } from "next/server";
import { AuthorizationError, requirePermission } from "@/lib/auth/server-auth";
import { getServerPayPalEnv, getServerStripeEnv } from "@/lib/env";
import { updateFinancialSettingsSchema } from "@/lib/db/finance-models";
import {
  getFinancialSettings,
  updateFinancialSettings,
} from "@/lib/db/repositories/finance.repository";

export async function GET() {
  try {
    await requirePermission("finance:read");
    const settings = await getFinancialSettings();
    const stripe = getServerStripeEnv();
    const paypal = getServerPayPalEnv();

    return NextResponse.json({
      settings,
      providers: {
        stripe: {
          configured: stripe.configured,
          mode: stripe.mode,
          missing: stripe.missing,
        },
        paypal: {
          configured: paypal.configured,
          mode: paypal.mode,
          missing: paypal.missing,
        },
      },
    });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json({ error: "Failed to load financial settings" }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await requirePermission("finance_settings:manage");
    const parsed = updateFinancialSettingsSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid financial settings" },
        { status: 400 }
      );
    }

    const settings = await updateFinancialSettings({
      actorUid: user.uid,
      actorRole: user.role,
      settings: parsed.data,
    });

    return NextResponse.json({ settings });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to save settings" },
      { status: 400 }
    );
  }
}
