import { getAdminDb } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { nowTimestamp, toIsoString } from "@/lib/firebase/timestamps";
import type { UserRole } from "@/lib/auth/roles";
import type {
  AcademicPeriodDocument,
  AcademicPeriodStatus,
} from "@/lib/db/academic-models";
import { DomainError } from "@/lib/db/errors";
import { writeAuditLog } from "./audit-logs.repository";

function mapPeriod(
  id: string,
  d: Record<string, unknown>
): AcademicPeriodDocument {
  return {
    id,
    code: String(d.code ?? id),
    name: String(d.name ?? ""),
    startDate: String(d.startDate ?? ""),
    endDate: String(d.endDate ?? ""),
    registrationStartDate:
      typeof d.registrationStartDate === "string"
        ? d.registrationStartDate
        : null,
    registrationEndDate:
      typeof d.registrationEndDate === "string" ? d.registrationEndDate : null,
    status: (d.status as AcademicPeriodStatus) ?? "draft",
    notes: String(d.notes ?? ""),
    createdAt: toIsoString(d.createdAt) ?? new Date().toISOString(),
    updatedAt: toIsoString(d.updatedAt) ?? new Date().toISOString(),
  };
}

export async function listAcademicPeriods(): Promise<
  Array<AcademicPeriodDocument & { enrollmentCount: number }>
> {
  const db = getAdminDb();
  const [periodsSnap, enrollmentsSnap] = await Promise.all([
    db.collection(COLLECTIONS.academicPeriods).orderBy("startDate", "desc").get(),
    db.collection(COLLECTIONS.enrollments).select("academicPeriodId").get(),
  ]);

  const counts = new Map<string, number>();
  for (const doc of enrollmentsSnap.docs) {
    const pid = String(doc.data().academicPeriodId ?? "");
    if (pid) counts.set(pid, (counts.get(pid) ?? 0) + 1);
  }

  return periodsSnap.docs.map((doc) => ({
    ...mapPeriod(doc.id, doc.data()),
    enrollmentCount: counts.get(doc.id) ?? 0,
  }));
}

export async function createAcademicPeriodAuthorized(params: {
  actorUid: string;
  actorRole: UserRole;
  code: string;
  name: string;
  startDate: string;
  endDate: string;
  registrationStartDate?: string | null;
  registrationEndDate?: string | null;
  status: AcademicPeriodStatus;
  notes: string;
}): Promise<AcademicPeriodDocument> {
  const db = getAdminDb();
  const normalizedCode = params.code.trim().toUpperCase();

  const existingCode = await db
    .collection(COLLECTIONS.academicPeriods)
    .doc(normalizedCode)
    .get();
  if (existingCode.exists) {
    throw new DomainError(
      "DUPLICATE_PERIOD_CODE",
      `Academic period code ${normalizedCode} already exists.`,
      409
    );
  }

  if (params.status === "active") {
    const activeSnap = await db
      .collection(COLLECTIONS.academicPeriods)
      .where("status", "==", "active")
      .limit(1)
      .get();
    if (!activeSnap.empty) {
      throw new DomainError(
        "CONFLICTING_ACTIVE_PERIOD",
        "Another academic period is currently active. Close it before activating a new period.",
        409
      );
    }
  }

  const now = nowTimestamp();
  const data = {
    code: normalizedCode,
    name: params.name.trim(),
    startDate: params.startDate,
    endDate: params.endDate,
    registrationStartDate: params.registrationStartDate ?? null,
    registrationEndDate: params.registrationEndDate ?? null,
    status: params.status,
    notes: params.notes,
    createdAt: now,
    updatedAt: now,
  };

  await db.collection(COLLECTIONS.academicPeriods).doc(normalizedCode).set(data);

  await writeAuditLog({
    action: "academic_period.created",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.academicPeriods,
    targetId: normalizedCode,
    summary: `Created academic period ${params.name} (${normalizedCode})`,
    metadata: { startDate: params.startDate, endDate: params.endDate, status: params.status },
  });

  return mapPeriod(normalizedCode, data);
}

export async function updateAcademicPeriodAuthorized(params: {
  actorUid: string;
  actorRole: UserRole;
  periodId: string;
  updates: Partial<{
    name: string;
    startDate: string;
    endDate: string;
    registrationStartDate: string | null;
    registrationEndDate: string | null;
    status: AcademicPeriodStatus;
    notes: string;
  }>;
}): Promise<AcademicPeriodDocument> {
  const db = getAdminDb();
  const ref = db.collection(COLLECTIONS.academicPeriods).doc(params.periodId);
  const snap = await ref.get();
  if (!snap.exists) {
    throw new DomainError("PERIOD_NOT_FOUND", "Academic period not found", 404);
  }

  const existing = mapPeriod(snap.id, snap.data() ?? {});

  const nextStart = params.updates.startDate ?? existing.startDate;
  const nextEnd = params.updates.endDate ?? existing.endDate;
  if (nextEnd <= nextStart) {
    throw new DomainError(
      "INVALID_DATE_RANGE",
      "End date must be after start date.",
      400
    );
  }

  if (params.updates.status === "active" && existing.status !== "active") {
    const activeSnap = await db
      .collection(COLLECTIONS.academicPeriods)
      .where("status", "==", "active")
      .get();
    const otherActive = activeSnap.docs.some((d) => d.id !== params.periodId);
    if (otherActive) {
      throw new DomainError(
        "CONFLICTING_ACTIVE_PERIOD",
        "Another academic period is currently active. Close it first.",
        409
      );
    }
  }

  await ref.update({ ...params.updates, updatedAt: nowTimestamp() });

  await writeAuditLog({
    action: "academic_period.updated",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.academicPeriods,
    targetId: params.periodId,
    summary: `Updated academic period ${existing.code}`,
    metadata: {
      previousStatus: existing.status,
      newStatus: params.updates.status ?? existing.status,
    },
  });

  const updated = await ref.get();
  return mapPeriod(updated.id, updated.data() ?? {});
}
