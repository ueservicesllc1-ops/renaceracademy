import { NextRequest, NextResponse } from "next/server";
import { AuthorizationError, requirePermission } from "@/lib/auth/server-auth";
import {
  registerAdmissionDocumentSchema,
  reviewAdmissionDocumentSchema,
} from "@/lib/db/admissions-lifecycle-models";
import {
  getAdmissionDocumentById,
  listAdmissionDocuments,
  registerAdmissionDocument,
  reviewAdmissionDocument,
} from "@/lib/db/repositories/admissions-lifecycle.repository";
import { getServerStorageEnv } from "@/lib/env";

export async function GET(request: NextRequest) {
  try {
    await requirePermission("admissions:documents:manage");
    const sp = request.nextUrl.searchParams;
    const documentId = sp.get("downloadDocumentId");
    if (documentId) {
      const doc = await getAdmissionDocumentById(documentId);
      if (!doc || doc.uploadStatus !== "uploaded") {
        return NextResponse.json(
          { error: "Admission document is not available" },
          { status: 404 }
        );
      }
      const storage = getServerStorageEnv();
      return NextResponse.json({
        configured: storage.configured,
        proxyMode: true,
        url: storage.configured
          ? `/api/media/admissions/${encodeURIComponent(doc.id)}`
          : null,
        expiresInSeconds: 0,
      });
    }
    const applicationId = sp.get("applicationId");
    if (!applicationId) {
      return NextResponse.json({ error: "applicationId is required" }, { status: 400 });
    }
    const items = await listAdmissionDocuments(applicationId);
    // Strip raw B2 storage keys before returning
    const safeItems = items.map(({ storageKey: _k, ...rest }) => {
      void _k;
      return rest;
    });
    return NextResponse.json({ items: safeItems });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json({ error: "Failed to load documents" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requirePermission("admissions:documents:manage");
    const parsed = registerAdmissionDocumentSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid document metadata" },
        { status: 400 }
      );
    }

    const item = await registerAdmissionDocument({
      ...parsed.data,
      actorUid: user.uid,
    });
    return NextResponse.json({ item }, { status: 201 });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to register document" },
      { status: 400 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await requirePermission("admissions:documents:manage");
    const parsed = reviewAdmissionDocumentSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid document review" },
        { status: 400 }
      );
    }

    const result = await reviewAdmissionDocument({
      documentId: parsed.data.documentId,
      status: parsed.data.status,
      reviewNotes: parsed.data.reviewNotes,
      actorUid: user.uid,
      actorRole: user.role,
    });

    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to review document" },
      { status: 400 }
    );
  }
}
