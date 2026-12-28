import { NextRequest, NextResponse } from "next/server";
import { AuthorizationError, requirePermission } from "@/lib/auth/server-auth";
import { createTuitionPlanSchema } from "@/lib/db/finance-models";
import {
  createTuitionPlan,
  listTuitionPlans,
} from "@/lib/db/repositories/finance.repository";

export async function GET(request: NextRequest) {
  try {
    await requirePermission("finance:read");
    const sp = request.nextUrl.searchParams;
    const items = await listTuitionPlans({
      programId: sp.get("programId") || undefined,
    });
    return NextResponse.json({ items });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json({ error: "Failed to load tuition plans" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requirePermission("tuition:manage");
    const parsed = createTuitionPlanSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid tuition plan" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const item = await createTuitionPlan({
      actorUid: user.uid,
      actorRole: user.role,
      input: {
        code: d.code,
        name: d.name,
        description: d.description,
        programId: d.programId,
        academicLevelId: d.academicLevelId ?? null,
        modality: d.modality,
        currency: d.currency,
        enrollmentFeeCents: d.enrollmentFeeCents,
        monthlyTuitionCents: d.monthlyTuitionCents,
        oneTimeChargeCents: d.oneTimeChargeCents,
        billingFrequency: d.billingFrequency,
        effectiveDate: d.effectiveDate,
        expirationDate: d.expirationDate ?? null,
        status: d.status,
      },
    });

    return NextResponse.json({ item }, { status: 201 });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to create tuition plan" },
      { status: 400 }
    );
  }
}
