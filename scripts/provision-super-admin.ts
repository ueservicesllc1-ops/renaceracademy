/**
 * One-Time Super Administrator Provisioning Script
 * ------------------------------------------------
 * Securely creates or elevates a single super_admin account using
 * server-side Firebase Admin credentials and environment variables.
 *
 * Required env vars:
 *  - PROVISION_ADMIN_EMAIL
 *  - PROVISION_ADMIN_NAME
 *  - PROVISION_ADMIN_PASSWORD (minimum 12 characters; NEVER hardcoded)
 */

import { getAdminAuth, getAdminDb } from "../src/lib/firebase/admin";
import { COLLECTIONS } from "../src/lib/firebase/collections";
import { nowTimestamp } from "../src/lib/firebase/timestamps";
import { writeAuditLog } from "../src/lib/db/repositories/audit-logs.repository";

async function provisionSuperAdmin() {
  const email = (process.env.PROVISION_ADMIN_EMAIL ?? "").trim().toLowerCase();
  const fullName = (process.env.PROVISION_ADMIN_NAME ?? "").trim();
  const password = process.env.PROVISION_ADMIN_PASSWORD ?? "";

  if (!email || !email.includes("@")) {
    throw new Error("PROVISION_ADMIN_EMAIL must be a valid email address.");
  }
  if (fullName.length < 2) {
    throw new Error("PROVISION_ADMIN_NAME is required.");
  }
  if (password.length < 12) {
    throw new Error(
      "PROVISION_ADMIN_PASSWORD must be at least 12 characters long."
    );
  }

  const auth = getAdminAuth();
  const db = getAdminDb();

  let userRecord;
  try {
    userRecord = await auth.getUserByEmail(email);
  } catch {
    userRecord = await auth.createUser({
      email,
      password,
      displayName: fullName,
      emailVerified: true,
    });
  }

  const now = nowTimestamp();

  await auth.setCustomUserClaims(userRecord.uid, {
    role: "super_admin",
    accountStatus: "active",
  });

  await db
    .collection(COLLECTIONS.users)
    .doc(userRecord.uid)
    .set(
      {
        uid: userRecord.uid,
        fullName,
        email,
        phone: null,
        photoURL: null,
        role: "super_admin",
        accountStatus: "active",
        preferredLanguage: "es",
        emailVerified: true,
        createdAt: now,
        updatedAt: now,
        lastLoginAt: null,
      },
      { merge: true }
    );

  await writeAuditLog({
    action: "user.role_changed",
    actorUid: "system-provision-script",
    actorRole: "system",
    targetCollection: COLLECTIONS.users,
    targetId: userRecord.uid,
    summary: `Provisioned super_admin account for ${email}`,
    metadata: { email, role: "super_admin" },
  });

  console.log(`Super administrator provisioned: ${email} (${userRecord.uid})`);
}

provisionSuperAdmin().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
