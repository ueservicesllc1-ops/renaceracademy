"use client";

import { getApps, initializeApp, type FirebaseApp } from "firebase/app";
import {
  connectAuthEmulator,
  getAuth,
  type Auth,
} from "firebase/auth";
import {
  connectFirestoreEmulator,
  getFirestore,
  type Firestore,
} from "firebase/firestore";
import { getClientFirebaseEnv, isEmulatorModeEnabled } from "@/lib/env";

let clientApp: FirebaseApp | null = null;
let clientAuth: Auth | null = null;
let clientDb: Firestore | null = null;
let emulatorsConnected = false;

export function isFirebaseClientConfigured(): boolean {
  return getClientFirebaseEnv().configured;
}

export function getFirebaseClientApp(): FirebaseApp | null {
  if (clientApp) return clientApp;

  const env = getClientFirebaseEnv();
  if (!env.configured || !env.config) {
    return null;
  }

  clientApp =
    getApps().length > 0 ? getApps()[0] : initializeApp(env.config);
  return clientApp;
}

export function getFirebaseClientAuth(): Auth | null {
  if (clientAuth) return clientAuth;
  const app = getFirebaseClientApp();
  if (!app) return null;

  clientAuth = getAuth(app);

  if (isEmulatorModeEnabled() && !emulatorsConnected) {
    const authHost =
      process.env.NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST || "127.0.0.1:9099";
    connectAuthEmulator(clientAuth, `http://${authHost}`, {
      disableWarnings: true,
    });
  }

  return clientAuth;
}

export function getFirebaseClientDb(): Firestore | null {
  if (clientDb) return clientDb;
  const app = getFirebaseClientApp();
  if (!app) return null;

  clientDb = getFirestore(app);

  if (isEmulatorModeEnabled() && !emulatorsConnected) {
    const hostPort =
      process.env.NEXT_PUBLIC_FIRESTORE_EMULATOR_HOST || "127.0.0.1:8080";
    const [host, portStr] = hostPort.split(":");
    connectFirestoreEmulator(clientDb, host || "127.0.0.1", Number(portStr) || 8080);
    emulatorsConnected = true;
  }

  return clientDb;
}
