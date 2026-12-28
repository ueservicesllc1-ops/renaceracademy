import { getAdminDb } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { nowTimestamp, toIsoString } from "@/lib/firebase/timestamps";
import type { UserRole } from "@/lib/auth/roles";
import type { InstitutionalSettingsDocument } from "@/lib/db/models";
import { writeAuditLog } from "./audit-logs.repository";

const DEFAULT_SETTINGS_DOC_ID = "default";

export async function getInstitutionalSettings(): Promise<InstitutionalSettingsDocument> {
  const db = getAdminDb();
  const snap = await db
    .collection(COLLECTIONS.institutionConfig)
    .doc(DEFAULT_SETTINGS_DOC_ID)
    .get();

  const d = snap.exists ? snap.data() ?? {} : {};
  return {
    id: DEFAULT_SETTINGS_DOC_ID,
    academyName: String(d.academyName ?? d.institutionName ?? "RENACER MUSIC ACADEMY"),
    logoReference: String(d.logoReference ?? "/brand/favicon.svg"),
    contactEmail: String(d.contactEmail ?? ""),
    contactPhone: String(d.contactPhone ?? ""),
    address: String(d.address ?? ""),
    defaultLanguage: d.defaultLanguage === "en" ? "en" : "es",
    supportedLanguages: Array.isArray(d.supportedLanguages)
      ? (d.supportedLanguages.filter((l) => l === "es" || l === "en") as Array<"es" | "en">)
      : ["es", "en"],
    timeZone: String(d.timeZone ?? "America/New_York"),
    brandingNotes: String(d.brandingNotes ?? ""),
    updatedAt: toIsoString(d.updatedAt) ?? "",
    updatedByUid: typeof d.updatedByUid === "string" ? d.updatedByUid : null,
  };
}

export async function updateInstitutionalSettingsAuthorized(params: {
  actorUid: string;
  actorRole: UserRole;
  settings: {
    academyName: string;
    logoReference: string;
    contactEmail: string;
    contactPhone: string;
    address: string;
    defaultLanguage: "es" | "en";
    supportedLanguages: Array<"es" | "en">;
    timeZone: string;
    brandingNotes: string;
  };
}): Promise<InstitutionalSettingsDocument> {
  const db = getAdminDb();
  const now = nowTimestamp();

  await db
    .collection(COLLECTIONS.institutionConfig)
    .doc(DEFAULT_SETTINGS_DOC_ID)
    .set(
      {
        ...params.settings,
        updatedAt: now,
        updatedByUid: params.actorUid,
      },
      { merge: true }
    );

  await writeAuditLog({
    action: "settings.updated",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.institutionConfig,
    targetId: DEFAULT_SETTINGS_DOC_ID,
    summary: "Updated institutional settings",
    metadata: {
      academyName: params.settings.academyName,
      defaultLanguage: params.settings.defaultLanguage,
      timeZone: params.settings.timeZone,
    },
  });

  return getInstitutionalSettings();
}
