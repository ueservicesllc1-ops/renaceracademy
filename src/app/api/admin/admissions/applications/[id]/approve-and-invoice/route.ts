import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requirePermission } from "@/lib/auth/server-auth";
import { approveApplicationAndSendPaymentLink } from "@/lib/admissions/admission-payment-provisioning";
import { handleApiError } from "@/lib/api/error-response";

const schema = z.object({
  enrollmentFeeCents: z.number().int().min(0).max(500_000),
  firstMonthTuitionCents: z.number().int().min(0).max(500_000),
  notes: z.string().trim().max(1000).optional(),
});

/**
 * POST /api/admin/admissions/applications/[id]/approve-and-invoice
 * Approves an application, generates a Stripe Checkout payment link for
 * Enrollment Fee + First Month Tuition, and emails the applicant.
 */
export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requirePermission("admissions:decide");
    const { id } = await context.params;
    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Montos inválidos" },
        { status: 400 }
      );
    }

    const origin = process.env.NEXT_PUBLIC_SITE_URL || request.nextUrl.origin;
    const result = await approveApplicationAndSendPaymentLink({
      applicationId: id,
      enrollmentFeeCents: parsed.data.enrollmentFeeCents,
      firstMonthTuitionCents: parsed.data.firstMonthTuitionCents,
      origin,
      actorUid: user.uid,
      actorRole: user.role,
      notes: parsed.data.notes,
    });

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return handleApiError(error, "No se pudo aprobar y generar el enlace de pago");
  }
}
