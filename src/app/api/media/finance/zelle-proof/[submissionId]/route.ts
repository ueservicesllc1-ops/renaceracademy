import { NextRequest, NextResponse } from "next/server";
import {
  AuthorizationError,
  checkUserPermission,
  requireAuth,
} from "@/lib/auth/server-auth";
import {
  getInvoiceById,
  getZelleSubmissionById,
} from "@/lib/db/repositories/finance.repository";
import { canUserAccessZelleProof } from "@/lib/storage/media-access";
import {
  checkMediaProxyRateLimit,
  proxyB2ObjectStream,
} from "@/lib/storage/b2-proxy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function handleZelleProofProxy(
  request: NextRequest,
  context: { params: Promise<{ submissionId: string }> },
  method: "GET" | "HEAD"
) {
  try {
    const user = await requireAuth();

    const rate = checkMediaProxyRateLimit({
      actorUid: user.uid,
      action: "download",
    });
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Download rate limit exceeded" },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfterSeconds ?? 10) },
        }
      );
    }

    const { submissionId } = await context.params;
    const submission = await getZelleSubmissionById(submissionId);
    if (!submission || !submission.proofStorageKey) {
      return NextResponse.json(
        { error: "Zelle payment proof not found" },
        { status: 404 }
      );
    }

    const invoice = await getInvoiceById(submission.invoiceId);
    if (!invoice) {
      return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
    }

    const canAccessFinanceAdmin =
      checkUserPermission(user, "finance:write") ||
      checkUserPermission(user, "finance:read");

    const decision = canUserAccessZelleProof({
      user,
      invoice,
      canAccessFinanceAdmin,
    });
    if (!decision.allowed) {
      return NextResponse.json(
        { error: decision.reason ?? "Access denied" },
        { status: decision.status }
      );
    }

    const downloadFlag = request.nextUrl.searchParams.get("download") === "1";

    return proxyB2ObjectStream({
      storageKey: submission.proofStorageKey,
      method,
      rangeHeader: request.headers.get("range"),
      fileName: submission.proofFileName || `zelle-proof-${submission.id}`,
      fallbackContentType: "application/octet-stream",
      disposition: downloadFlag ? "attachment" : "inline",
      signal: request.signal,
    });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.statusCode }
      );
    }
    return NextResponse.json(
      { error: "Failed to stream Zelle payment proof" },
      { status: 500 }
    );
  }
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ submissionId: string }> }
) {
  return handleZelleProofProxy(request, context, "GET");
}

export async function HEAD(
  request: NextRequest,
  context: { params: Promise<{ submissionId: string }> }
) {
  return handleZelleProofProxy(request, context, "HEAD");
}
