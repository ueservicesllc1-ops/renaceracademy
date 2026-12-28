import { NextRequest, NextResponse } from "next/server";
import { AuthorizationError, requirePermission } from "@/lib/auth/server-auth";
import {
  assignStudentDiscountSchema,
  createDiscountOrScholarshipSchema,
} from "@/lib/db/finance-models";
import {
  assignDiscountOrScholarshipToStudent,
  createDiscountOrScholarship,
  listDiscounts,
  listScholarships,
  listStudentDiscountAssignments,
} from "@/lib/db/repositories/finance.repository";

export async function GET() {
  try {
    await requirePermission("finance:read");
    const [discounts, scholarships, assignments] = await Promise.all([
      listDiscounts(),
      listScholarships(),
      listStudentDiscountAssignments(),
    ]);
    return NextResponse.json({ discounts, scholarships, assignments });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json({ error: "Failed to load discounts & scholarships" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const entity = body.entity === "scholarship" ? "scholarship" : "discount";
    const user = await requirePermission(
      entity === "scholarship" ? "scholarships:manage" : "discounts:manage"
    );

    const parsed = createDiscountOrScholarshipSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid payload" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const result = await createDiscountOrScholarship({
      entity: d.entity,
      actorUid: user.uid,
      actorRole: user.role,
      input: {
        code: d.code,
        name: d.name,
        description: d.description,
        category: d.category,
        type: d.type,
        value: d.value,
        eligibilityRules: d.eligibilityRules,
        startDate: d.startDate,
        endDate: d.endDate ?? null,
        maxDurationMonths: d.maxDurationMonths ?? null,
        approvalAuthority: d.approvalAuthority,
      },
    });

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to save" },
      { status: 400 }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const sourceType = body.sourceType === "scholarship" ? "scholarship" : "discount";
    const user = await requirePermission(
      sourceType === "scholarship" ? "scholarships:manage" : "discounts:manage"
    );

    const parsed = assignStudentDiscountSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid assignment payload" },
        { status: 400 }
      );
    }

    const result = await assignDiscountOrScholarshipToStudent({
      studentId: parsed.data.studentId,
      sourceType: parsed.data.sourceType,
      sourceId: parsed.data.sourceId,
      startDate: parsed.data.startDate,
      endDate: parsed.data.endDate ?? null,
      actorUid: user.uid,
      actorRole: user.role,
    });

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to assign" },
      { status: 400 }
    );
  }
}
