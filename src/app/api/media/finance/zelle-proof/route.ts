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
import { getAdminDb } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { nowTimestamp } from "@/lib/firebase/timestamps";
import { writeAuditLog } from "@/lib/db/repositories/audit-logs.repository";
import { canUserAccessZelleProof } from "@/lib/storage/media-access";
import {
  buildZelleProofStorageKey,
  checkMediaProxyRateLimit,
  peekStreamHeaderBytes,
  streamUploadToB2,
  validateProxyUploadPolicy,
} from "@/lib/storage/b2-proxy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/media/finance/zelle-proof
 * Centralized Railway B2 Upload Proxy for Zelle payment proof files.
 * Strictly enforces responsible-payer authorization for parents, student invoice ownership,
 * and finance-admin permissions. Never exposes raw B2 keys or credentials to the browser.
 *
 * Accepts multipart/form-data with:
 * - `file` (PDF/JPEG/PNG/WebP, max 10 MB)
 * - `submissionId` (existing pending Zelle submission ID)
 */
export async function POST(request: NextRequest) {
  try {
    const user = await requireAuth();

    const rate = checkMediaProxyRateLimit({
      actorUid: user.uid,
      action: "upload",
    });
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Upload rate limit exceeded. Please wait and try again." },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfterSeconds ?? 60) },
        }
      );
    }

    const form = await request.formData();
    const file = form.get("file");
    const submissionId = String(form.get("submissionId") ?? "").trim();

    if (!submissionId) {
      return NextResponse.json(
        { error: "submissionId is required" },
        { status: 400 }
      );
    }
    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "A proof file (PDF/JPEG/PNG/WebP) is required" },
        { status: 400 }
      );
    }

    const submission = await getZelleSubmissionById(submissionId);
    if (!submission) {
      return NextResponse.json(
        { error: "Zelle payment submission not found" },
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

    const { headerBytes, replayStream } = await peekStreamHeaderBytes(
      file.stream(),
      16
    );
    const policy = validateProxyUploadPolicy({
      purpose: "zelle_proof",
      fileName: file.name,
      mimeType: file.type || "application/octet-stream",
      fileSizeBytes: file.size,
      headerBytes,
    });
    if (!policy.valid) {
      await replayStream.cancel().catch(() => undefined);
      return NextResponse.json(
        { error: policy.error ?? "Invalid payment proof file" },
        { status: 400 }
      );
    }

    const storageKey = buildZelleProofStorageKey({
      invoiceId: invoice.id,
      submissionId: submission.id,
      safeFileName: policy.safeFileName,
    });

    const uploadResult = await streamUploadToB2({
      storageKey,
      contentType: policy.normalizedMime,
      contentLength: file.size,
      body: replayStream,
      maxBytes: policy.maxBytes,
      signal: request.signal,
    });

    if (!uploadResult.configured) {
      return NextResponse.json(
        {
          error:
            "Private Backblaze B2 storage is not configured on the server.",
          configured: false,
        },
        { status: 503 }
      );
    }

    if (!uploadResult.uploaded) {
      return NextResponse.json(
        {
          error:
            uploadResult.error ??
            "Could not upload and verify Zelle proof in private storage",
        },
        { status: 422 }
      );
    }

    const db = getAdminDb();
    await db
      .collection(COLLECTIONS.paymentSubmissions)
      .doc(submission.id)
      .update({
        proofStorageKey: storageKey,
        proofFileName: policy.safeFileName,
        updatedAt: nowTimestamp(),
      });

    await writeAuditLog({
      action: "zelle.submitted",
      actorUid: user.uid,
      actorRole: user.role,
      targetCollection: COLLECTIONS.paymentSubmissions,
      targetId: submission.id,
      summary: `Proxy-streamed Zelle payment proof (${policy.safeFileName}) for invoice ${invoice.invoiceNumber}`,
      metadata: {
        invoiceId: invoice.id,
        verifiedSizeBytes: uploadResult.verifiedSizeBytes,
      },
    });

    return NextResponse.json(
      {
        submissionId: submission.id,
        proofFileName: policy.safeFileName,
        verifiedSizeBytes: uploadResult.verifiedSizeBytes,
        downloadUrl: `/api/media/finance/zelle-proof/${encodeURIComponent(
          submission.id
        )}`,
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.statusCode }
      );
    }
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to upload Zelle payment proof",
      },
      { status: 400 }
    );
  }
}
