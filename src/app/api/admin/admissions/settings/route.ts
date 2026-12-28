import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthorizationError, requirePermission } from "@/lib/auth/server-auth";
import { ONBOARDING_TASK_KEYS } from "@/lib/db/admissions-lifecycle-models";
import {
  getAdmissionsSettings,
  updateAdmissionsSettings,
} from "@/lib/db/repositories/admissions-lifecycle.repository";

const updateSchema = z.object({
  applicationsOpen: z.boolean(),
  requirePaymentBeforeActivation: z.boolean(),
  mandatoryOnboardingTasks: z.array(z.enum(ONBOARDING_TASK_KEYS)).min(1),
  auditionRequiredProgramIds: z.array(z.string().trim().min(1)).default([]),
});

export async function GET() {
  try {
    await requirePermission("admissions:read");
    const settings = await getAdmissionsSettings();
    return NextResponse.json({ settings });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json({ error: "Failed to load admissions settings" }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await requirePermission("admissions:decide");
    const parsed = updateSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid settings" },
        { status: 400 }
      );
    }

    const settings = await updateAdmissionsSettings({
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
