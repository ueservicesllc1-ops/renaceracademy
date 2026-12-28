import { NextRequest, NextResponse } from "next/server";
import { AuthorizationError, requirePermission } from "@/lib/auth/server-auth";
import {
  createRefundSchema,
  verifyZelleSubmissionSchema,
} from "@/lib/db/finance-models";
import {
  listPayments,
  listRefunds,
  listZelleSubmissions,
  recordRefund,
  verifyZelleSubmission,
} from "@/lib/db/repositories/finance.repository";

export async function GET(request: NextRequest) {
  try {
    await requirePermission("payments:read");
    const studentId = request.nextUrl.searchParams.get("studentId") || undefined;
    const [payments, zelleSubmissions, refunds] = await Promise.all([
      listPayments({ studentId }),
      listZelleSubmissions({ studentId }),
      listRefunds(),
    ]);
    return NextResponse.json({ payments, zelleSubmissions, refunds });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json({ error: "Failed to load payments" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requirePermission("payments:verify");
    const parsed = verifyZelleSubmissionSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid Zelle verification payload" },
        { status: 400 }
      );
    }

    const result = await verifyZelleSubmission({
      submissionId: parsed.data.submissionId,
      decision: parsed.data.decision,
      verificationNotes: parsed.data.verificationNotes,
      actorUid: user.uid,
      actorRole: user.role,
    });

    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to verify Zelle submission" },
      { status: 400 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await requirePermission("payments:refund");
    const parsed = createRefundSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid refund payload" },
        { status: 400 }
      );
    }

    const refund = await recordRefund({
      paymentId: parsed.data.paymentId,
      amountCents: parsed.data.amountCents,
      reason: parsed.data.reason,
      idempotencyKey: parsed.data.idempotencyKey,
      providerRefundReference: parsed.data.providerRefundReference ?? null,
      providerConfirmed: parsed.data.providerConfirmed,
      actorUid: user.uid,
      actorRole: user.role,
    });

    return NextResponse.json({ refund });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to record refund" },
      { status: 400 }
    );
  }
}
