import { getAdminDb } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { nowTimestamp, toIsoString } from "@/lib/firebase/timestamps";
import type { UserRole } from "@/lib/auth/roles";
import type {
  AdmissionDocument,
  AdmissionStatus,
  Modality,
  PaginationOptions,
} from "@/lib/db/models";
import { DomainError } from "@/lib/db/errors";
import { writeAuditLog } from "./audit-logs.repository";

function mapAdmissionDoc(
  id: string,
  d: Record<string, unknown>
): AdmissionDocument {
  return {
    id,
    applicantName: String(d.applicantName ?? ""),
    guardianName: typeof d.guardianName === "string" ? d.guardianName : null,
    email: String(d.email ?? ""),
    phone: typeof d.phone === "string" ? d.phone : null,
    ageGroup: (d.ageGroup as AdmissionDocument["ageGroup"]) ?? "adult",
    programId: String(d.programId ?? ""),
    modality: (d.modality as Modality) ?? "in_person",
    preferredLanguage: d.preferredLanguage === "en" ? "en" : "es",
    experienceNotes: String(d.experienceNotes ?? ""),
    status: (d.status as AdmissionStatus) ?? "pending_review",
    reviewNotes: String(d.reviewNotes ?? ""),
    reviewedByUid: typeof d.reviewedByUid === "string" ? d.reviewedByUid : null,
    reviewedAt: toIsoString(d.reviewedAt),
    createdAt: toIsoString(d.createdAt) ?? new Date().toISOString(),
    updatedAt: toIsoString(d.updatedAt) ?? new Date().toISOString(),
  };
}

export async function listAdmissions(
  options: PaginationOptions & { status?: AdmissionStatus } = {}
): Promise<{ items: AdmissionDocument[]; nextCursor: string | null }> {
  const db = getAdminDb();
  const pageLimit = Math.min(Math.max(options.limit ?? 20, 1), 50);

  let query: FirebaseFirestore.Query = db.collection(COLLECTIONS.admissions);
  if (options.status) {
    query = query.where("status", "==", options.status);
  }
  query = query.orderBy("createdAt", "desc").limit(pageLimit + 1);

  if (options.startAfterId) {
    const cursor = await db
      .collection(COLLECTIONS.admissions)
      .doc(options.startAfterId)
      .get();
    if (cursor.exists) {
      query = query.startAfter(cursor);
    }
  }

  const snap = await query.get();
  const hasMore = snap.docs.length > pageLimit;
  const docs = hasMore ? snap.docs.slice(0, pageLimit) : snap.docs;

  return {
    items: docs.map((doc) => mapAdmissionDoc(doc.id, doc.data())),
    nextCursor: hasMore ? docs[docs.length - 1]?.id ?? null : null,
  };
}

export async function updateAdmissionStatusAuthorized(params: {
  actorUid: string;
  actorRole: UserRole;
  admissionId: string;
  status: AdmissionStatus;
  reviewNotes: string;
}): Promise<AdmissionDocument> {
  const db = getAdminDb();
  const ref = db.collection(COLLECTIONS.admissions).doc(params.admissionId);
  const snap = await ref.get();
  if (!snap.exists) {
    throw new DomainError("ADMISSION_NOT_FOUND", "Admission record not found", 404);
  }

  const existing = mapAdmissionDoc(snap.id, snap.data() ?? {});
  const now = nowTimestamp();

  await ref.update({
    status: params.status,
    reviewNotes: params.reviewNotes,
    reviewedByUid: params.actorUid,
    reviewedAt: now,
    updatedAt: now,
  });

  await writeAuditLog({
    action: "admission.reviewed",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.admissions,
    targetId: params.admissionId,
    summary: `Admission ${params.admissionId} status changed from ${existing.status} to ${params.status}`,
    metadata: { previousStatus: existing.status, newStatus: params.status },
  });

  const updated = await ref.get();
  return mapAdmissionDoc(updated.id, updated.data() ?? {});
}
