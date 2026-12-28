import { NextRequest, NextResponse } from "next/server";
import {
  AuthorizationError,
  assertParentChildAccess,
  requireAuth,
} from "@/lib/auth/server-auth";
import { createZelleSubmissionSchema } from "@/lib/db/finance-models";
import {
  getInvoiceById,
  submitZellePayment,
} from "@/lib/db/repositories/finance.repository";

export async function POST(request: NextRequest) {
  try {
    const user = await requireAuth();
    const parsed = createZelleSubmissionSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid Zelle submission" },
        { status: 400 }
      );
    }

    const invoice = await getInvoiceById(parsed.data.invoiceId);
    if (!invoice) {
      return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
    }

    if (user.role === "student" && invoice.studentId !== user.uid) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }
    if (user.role === "parent" && invoice.responsiblePayerUid !== user.uid) {
      await assertParentChildAccess(user, invoice.studentId);
    }

    const submission = await submitZellePayment({
      invoiceId: invoice.id,
      submittedByUid: user.uid,
      actorRole: user.role,
      reportedAmountCents: parsed.data.reportedAmountCents,
      zelleReference: parsed.data.zelleReference,
      senderName: parsed.data.senderName,
      paymentDate: parsed.data.paymentDate,
      proofStorageKey: parsed.data.proofStorageKey ?? null,
      proofFileName: parsed.data.proofFileName ?? null,
    });

    return NextResponse.json({ submission }, { status: 201 });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to submit Zelle payment" },
      { status: 400 }
    );
  }
}
