import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  AuthorizationError,
  assertParentChildAccess,
  requireAuth,
} from "@/lib/auth/server-auth";
import { getInvoiceById } from "@/lib/db/repositories/finance.repository";
import {
  createPayPalOrder,
  createStripeCheckoutSession,
} from "@/lib/finance/providers";

const checkoutInputSchema = z.object({
  invoiceId: z.string().trim().min(1),
  provider: z.enum(["stripe", "paypal"]),
});

export async function POST(request: NextRequest) {
  try {
    const user = await requireAuth();
    const parsed = checkoutInputSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid checkout request" },
        { status: 400 }
      );
    }

    const invoice = await getInvoiceById(parsed.data.invoiceId);
    if (!invoice) {
      return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
    }
    if (invoice.outstandingBalanceCents <= 0 || invoice.status === "void") {
      return NextResponse.json(
        { error: "Invoice has no payable outstanding balance" },
        { status: 400 }
      );
    }

    // Verify authorization: student owns invoice, responsible payer, or linked parent
    if (user.role === "student" && invoice.studentId !== user.uid) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }
    if (user.role === "parent" && invoice.responsiblePayerUid !== user.uid) {
      await assertParentChildAccess(user, invoice.studentId);
    }

    const origin =
      process.env.NEXT_PUBLIC_SITE_URL || request.nextUrl.origin;

    if (parsed.data.provider === "stripe") {
      const session = await createStripeCheckoutSession({
        invoiceId: invoice.id,
        invoiceNumber: invoice.invoiceNumber,
        studentId: invoice.studentId,
        amountCents: invoice.outstandingBalanceCents,
        currency: invoice.currency,
        successUrl: `${origin}/student/finances/payments?checkout=submitted`,
        cancelUrl: `${origin}/student/finances/invoices?checkout=cancelled`,
      });
      if (!session.configured || !session.checkoutUrl) {
        return NextResponse.json(
          { error: session.error ?? "Stripe is not configured", configured: false },
          { status: 503 }
        );
      }
      return NextResponse.json({
        provider: "stripe",
        mode: session.mode,
        checkoutUrl: session.checkoutUrl,
      });
    }

    const order = await createPayPalOrder({
      invoiceId: invoice.id,
      invoiceNumber: invoice.invoiceNumber,
      amountCents: invoice.outstandingBalanceCents,
      currency: invoice.currency,
      returnUrl: `${origin}/student/finances/payments?paypal=returned`,
      cancelUrl: `${origin}/student/finances/invoices?paypal=cancelled`,
    });
    if (!order.configured || !order.approveUrl) {
      return NextResponse.json(
        { error: order.error ?? "PayPal is not configured", configured: false },
        { status: 503 }
      );
    }

    return NextResponse.json({
      provider: "paypal",
      mode: order.mode,
      orderId: order.orderId,
      approveUrl: order.approveUrl,
    });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json(
      { error: "Failed to initiate payment checkout" },
      { status: 500 }
    );
  }
}
