/**
 * One-Time Super Administrator Provisioning Script
 * ------------------------------------------------
 * Securely creates the initial institutional super_admin account using
 * server-side Firebase Admin credentials and environment variables.
 *
 * Safeguards:
 *  - Server-side Firebase Admin SDK only (no public HTTP route).
 *  - Never overwrites an existing super_admin account.
 *  - Idempotent when re-run for the already-provisioned super_admin email.
 *  - Never prints passwords, private keys, or tokens.
 *  - Runs post-provisioning verification across Firebase Auth, Custom Claims,
 *    Firestore `users/{uid}`, and RBAC permissions.
 *
 * Required env vars (in addition to FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY):
 *  - PROVISION_ADMIN_EMAIL
 *  - PROVISION_ADMIN_NAME
 *  - PROVISION_ADMIN_PASSWORD (minimum 12 characters; NEVER hardcoded)
 */

import { z } from "zod";
import { getAdminAuth, getAdminDb } from "../src/lib/firebase/admin";
import { COLLECTIONS } from "../src/lib/firebase/collections";
import { nowTimestamp } from "../src/lib/firebase/timestamps";
import { writeAuditLog } from "../src/lib/db/repositories/audit-logs.repository";
import { hasPermission } from "../src/lib/auth/permissions";

const provisionInputSchema = z.object({
  email: z.string().trim().email("PROVISION_ADMIN_EMAIL must be a valid email address.").toLowerCase(),
  fullName: z.string().trim().min(2, "PROVISION_ADMIN_NAME must be at least 2 characters.").max(120),
  password: z.string().min(12, "PROVISION_ADMIN_PASSWORD must be at least 12 characters long."),
});

async function provisionSuperAdmin() {
  const parsed = provisionInputSchema.safeParse({
    email: process.env.PROVISION_ADMIN_EMAIL ?? "",
    fullName: process.env.PROVISION_ADMIN_NAME ?? "",
    password: process.env.PROVISION_ADMIN_PASSWORD ?? "",
  });

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid provisioning input.");
  }

  const { email, fullName, password } = parsed.data;
  const auth = getAdminAuth();
  const db = getAdminDb();

  // Safeguard: Never overwrite or duplicate an existing super_admin
  const existingAdmins = await db
    .collection(COLLECTIONS.users)
    .where("role", "==", "super_admin")
    .limit(5)
    .get();

  if (!existingAdmins.empty) {
    const existingSame = existingAdmins.docs.find(
      (d) => String(d.data().email ?? "").toLowerCase() === email
    );
    if (!existingSame) {
      throw new Error(
        "An institutional super_admin account already exists. Refusing to overwrite or create a duplicate super_admin."
      );
    }

    const existingUid = existingSame.id;
    const authUser = await auth.getUser(existingUid);
    const claims = authUser.customClaims ?? {};
    const rbacOk =
      hasPermission("super_admin", "users:manage_privileged_roles") &&
      hasPermission("super_admin", "quality:policy:manage");

    console.log(
      JSON.stringify(
        {
          status: "ALREADY_PROVISIONED_IDEMPOTENT",
          uid: existingUid,
          email,
          authExists: Boolean(authUser.uid === existingUid),
          firestoreRole: existingSame.data().role,
          accountStatus: existingSame.data().accountStatus,
          claimsRole: claims.role ?? null,
          claimsStatus: claims.accountStatus ?? null,
          rbacVerified: rbacOk,
        },
        null,
        2
      )
    );
    return;
  }

  // Create or locate Firebase Auth user safely
  let userRecord;
  try {
    userRecord = await auth.getUserByEmail(email);
  } catch (err: unknown) {
    const code =
      typeof err === "object" && err !== null && "code" in err
        ? String((err as { code?: unknown }).code)
        : "";
    if (code !== "auth/user-not-found") {
      throw err;
    }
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

  await db.collection(COLLECTIONS.users).doc(userRecord.uid).set({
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
  });

  await writeAuditLog({
    action: "user.role_changed",
    actorUid: "system-provision-script",
    actorRole: "system",
    targetCollection: COLLECTIONS.users,
    targetId: userRecord.uid,
    summary: `Provisioned initial super_admin account for ${email}`,
    metadata: { email, role: "super_admin" },
  });

  // Post-provisioning verification (zero secrets printed)
  const [verifiedAuth, verifiedSnap] = await Promise.all([
    auth.getUser(userRecord.uid),
    db.collection(COLLECTIONS.users).doc(userRecord.uid).get(),
  ]);
  const verifiedDoc = verifiedSnap.data() ?? {};
  const verifiedClaims = verifiedAuth.customClaims ?? {};
  const rbacVerified =
    hasPermission("super_admin", "users:manage_privileged_roles") &&
    hasPermission("super_admin", "system:configure") &&
    hasPermission("super_admin", "quality:policy:manage");

  if (
    !verifiedSnap.exists ||
    verifiedAuth.uid !== verifiedDoc.uid ||
    verifiedDoc.role !== "super_admin" ||
    verifiedClaims.role !== "super_admin"
  ) {
    throw new Error("Post-provisioning verification failed: Auth/Firestore mismatch.");
  }

  console.log(
    JSON.stringify(
      {
        status: "PROVISIONED_AND_VERIFIED",
        uid: verifiedAuth.uid,
        email: verifiedDoc.email,
        role: verifiedDoc.role,
        accountStatus: verifiedDoc.accountStatus,
        uidMatchesAuthAndFirestore: verifiedAuth.uid === verifiedDoc.uid,
        claimsRole: verifiedClaims.role,
        claimsStatus: verifiedClaims.accountStatus,
        rbacVerified,
      },
      null,
      2
    )
  );
}

provisionSuperAdmin().catch((err) => {
  console.error(err instanceof Error ? err.message : "Provisioning failed.");
  process.exit(1);
});
