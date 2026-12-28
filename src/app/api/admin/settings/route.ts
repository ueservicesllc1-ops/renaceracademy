import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth/server-auth";
import { updateInstitutionalSettingsSchema } from "@/lib/db/models";
import {
  getInstitutionalSettings,
  updateInstitutionalSettingsAuthorized,
} from "@/lib/db/repositories/settings.repository";
import { handleApiError } from "@/lib/api/error-response";

export async function GET() {
  try {
    await requirePermission("settings:read");
    const settings = await getInstitutionalSettings();
    return NextResponse.json({ settings });
  } catch (error) {
    return handleApiError(error, "Failed to load institutional settings");
  }
}

export async function PUT(request: Request) {
  try {
    const actor = await requirePermission("settings:write");
    const body = await request.json();
    const parsed = updateInstitutionalSettingsSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid institutional settings payload",
          details: parsed.error.flatten().fieldErrors,
          code: "INVALID_INPUT",
        },
        { status: 400 }
      );
    }

    const settings = await updateInstitutionalSettingsAuthorized({
      actorUid: actor.uid,
      actorRole: actor.role,
      settings: parsed.data,
    });

    return NextResponse.json({ settings });
  } catch (error) {
    return handleApiError(error, "Failed to update institutional settings");
  }
}
