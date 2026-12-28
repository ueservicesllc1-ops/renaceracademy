import { cookies } from "next/headers";
import { getAdminAuth, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { getSessionCookieConfig } from "@/lib/env";

export interface VerifiedSessionToken {
  uid: string;
  email: string | null;
  emailVerified: boolean;
  claims: Record<string, unknown>;
}

export async function createSessionCookieFromIdToken(
  idToken: string,
  rememberMe = true
): Promise<void> {
  const auth = getAdminAuth();
  const cfg = getSessionCookieConfig();
  const expiresInMs = rememberMe ? cfg.maxAgeMs : 24 * 60 * 60 * 1000;
  const maxAgeSeconds = rememberMe ? cfg.maxAgeSeconds : 24 * 60 * 60;

  const sessionCookie = await auth.createSessionCookie(idToken, {
    expiresIn: expiresInMs,
  });

  const cookieStore = await cookies();
  cookieStore.set(cfg.name, sessionCookie, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: maxAgeSeconds,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cfg = getSessionCookieConfig();
  const cookieStore = await cookies();
  cookieStore.set(cfg.name, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

export async function verifyServerSession(): Promise<VerifiedSessionToken | null> {
  if (!isFirebaseAdminConfigured()) {
    return null;
  }

  const cfg = getSessionCookieConfig();
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get(cfg.name)?.value;

  if (!sessionCookie) {
    return null;
  }

  try {
    const auth = getAdminAuth();
    const decoded = await auth.verifySessionCookie(sessionCookie, true);
    return {
      uid: decoded.uid,
      email: decoded.email ?? null,
      emailVerified: Boolean(decoded.email_verified),
      claims: decoded as unknown as Record<string, unknown>,
    };
  } catch {
    return null;
  }
}
