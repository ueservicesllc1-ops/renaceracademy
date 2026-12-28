import { NextRequest, NextResponse } from "next/server";
import { AuthorizationError, requirePermission } from "@/lib/auth/server-auth";
import { updateGradingPolicySchema } from "@/lib/db/assessment-models";
import {
  getGradingPolicy,
  updateGradingPolicy,
} from "@/lib/db/repositories/assessments.repository";

export async function GET() {
  try {
    await requirePermission("grades:read");
    const policy = await getGradingPolicy();
    return NextResponse.json({ policy });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json({ error: "Failed to load grading policy" }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await requirePermission("settings:write");
    const parsed = updateGradingPolicySchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid grading policy" },
        { status: 400 }
      );
    }

    const policy = await updateGradingPolicy({
      actorUid: user.uid,
      actorRole: user.role,
      policy: parsed.data,
    });

    return NextResponse.json({ policy });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to update grading policy" },
      { status: 400 }
    );
  }
}
