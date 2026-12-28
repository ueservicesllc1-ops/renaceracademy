import {
  cert,
  getApps,
  initializeApp,
  type App,
} from "firebase-admin/app";
import { getAuth, type Auth } from "firebase-admin/auth";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { getServerFirebaseAdminEnv, isEmulatorModeEnabled } from "@/lib/env";

let adminApp: App | null = null;

export function isFirebaseAdminConfigured(): boolean {
  return getServerFirebaseAdminEnv().configured;
}

export function getAdminApp(): App {
  if (adminApp) return adminApp;

  const existing = getApps();
  if (existing.length > 0) {
    adminApp = existing[0];
    return adminApp;
  }

  const env = getServerFirebaseAdminEnv();
  if (!env.configured || !env.config) {
    throw new Error(
      `Firebase Admin SDK is not configured. Missing: ${env.missing.join(", ")}`
    );
  }

  if (isEmulatorModeEnabled()) {
    adminApp = initializeApp({ projectId: env.config.projectId });
    return adminApp;
  }

  adminApp = initializeApp({
    credential: cert({
      projectId: env.config.projectId,
      clientEmail: env.config.clientEmail,
      privateKey: env.config.privateKey,
    }),
    projectId: env.config.projectId,
  });

  return adminApp;
}

export function getAdminAuth(): Auth {
  return getAuth(getAdminApp());
}

export function getAdminDb(): Firestore {
  return getFirestore(getAdminApp());
}
