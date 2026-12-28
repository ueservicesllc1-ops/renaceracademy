"use client";

import {
  browserLocalPersistence,
  browserSessionPersistence,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from "firebase/auth";
import {
  getFirebaseClientAuth,
  isFirebaseClientConfigured,
} from "@/lib/firebase/client";
import type { UserDocument } from "@/lib/db/models";
import type { PublicRegistrationRole } from "./roles";

export interface AuthActionResult {
  ok: boolean;
  user?: UserDocument;
  redirectTo?: string;
  error?: string;
  code?: string;
}

function mapFirebaseAuthError(error: unknown, locale: "es" | "en"): string {
  const code =
    typeof error === "object" && error !== null && "code" in error
      ? String((error as { code: unknown }).code)
      : "";

  const isEs = locale === "es";

  switch (code) {
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return isEs
        ? "Credenciales incorrectas. Verifica tu correo y contraseña."
        : "Invalid credentials. Please check your email and password.";
    case "auth/email-already-in-use":
      return isEs
        ? "Ya existe una cuenta registrada con este correo electrónico."
        : "An account with this email address already exists.";
    case "auth/weak-password":
      return isEs
        ? "La contraseña es demasiado débil. Usa al menos 8 caracteres."
        : "Password is too weak. Please use at least 8 characters.";
    case "auth/too-many-requests":
      return isEs
        ? "Demasiados intentos. Espera unos minutos antes de intentar de nuevo."
        : "Too many attempts. Please wait a few minutes and try again.";
    case "auth/user-disabled":
      return isEs
        ? "Esta cuenta ha sido deshabilitada. Contacta a administración."
        : "This account has been disabled. Please contact administration.";
    default:
      return error instanceof Error
        ? error.message
        : isEs
        ? "Ocurrió un error inesperado durante la autenticación."
        : "An unexpected authentication error occurred.";
  }
}

export async function loginWithEmailPassword(params: {
  email: string;
  password: string;
  rememberMe: boolean;
  locale: "es" | "en";
}): Promise<AuthActionResult> {
  if (!isFirebaseClientConfigured()) {
    return {
      ok: false,
      code: "FIREBASE_NOT_CONFIGURED",
      error:
        params.locale === "es"
          ? "Firebase no está configurado todavía en .env.local. Configura las variables de entorno o inicia los emuladores."
          : "Firebase is not configured yet in .env.local. Add your Firebase credentials or start local emulators.",
    };
  }

  const auth = getFirebaseClientAuth();
  if (!auth) {
    return { ok: false, error: "Firebase Auth client unavailable." };
  }

  try {
    await setPersistence(
      auth,
      params.rememberMe ? browserLocalPersistence : browserSessionPersistence
    );

    const credential = await signInWithEmailAndPassword(
      auth,
      params.email.trim().toLowerCase(),
      params.password
    );
    const idToken = await credential.user.getIdToken(true);

    const response = await fetch("/api/auth/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken, rememberMe: params.rememberMe }),
    });

    const data = await response.json();
    if (!response.ok) {
      await signOut(auth);
      return {
        ok: false,
        error: data.error || "Unable to establish session.",
        code: data.code,
      };
    }

    return {
      ok: true,
      user: data.user,
      redirectTo: data.redirectTo,
    };
  } catch (error) {
    return {
      ok: false,
      error: mapFirebaseAuthError(error, params.locale),
    };
  }
}

export async function registerWithEmailPassword(params: {
  fullName: string;
  email: string;
  password: string;
  phone?: string;
  accountType: PublicRegistrationRole;
  preferredLanguage: "es" | "en";
}): Promise<AuthActionResult> {
  if (!isFirebaseClientConfigured()) {
    return {
      ok: false,
      code: "FIREBASE_NOT_CONFIGURED",
      error:
        params.preferredLanguage === "es"
          ? "Firebase no está configurado todavía en .env.local. Configura las variables de entorno o inicia los emuladores."
          : "Firebase is not configured yet in .env.local. Add your Firebase credentials or start local emulators.",
    };
  }

  const auth = getFirebaseClientAuth();
  if (!auth) {
    return { ok: false, error: "Firebase Auth client unavailable." };
  }

  try {
    const credential = await createUserWithEmailAndPassword(
      auth,
      params.email.trim().toLowerCase(),
      params.password
    );

    await updateProfile(credential.user, {
      displayName: params.fullName.trim(),
    });

    // Send email verification without blocking account creation
    sendEmailVerification(credential.user).catch(() => {
      // Handled gracefully if email delivery is unavailable in emulator/offline mode
    });

    const idToken = await credential.user.getIdToken(true);

    const response = await fetch("/api/auth/register-profile", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        idToken,
        fullName: params.fullName.trim(),
        phone: params.phone?.trim() || null,
        accountType: params.accountType,
        preferredLanguage: params.preferredLanguage,
      }),
    });

    const data = await response.json();
    if (!response.ok) {
      await signOut(auth);
      return {
        ok: false,
        error: data.error || "Unable to complete registration.",
        code: data.code,
      };
    }

    return {
      ok: true,
      user: data.user,
      redirectTo: data.redirectTo,
    };
  } catch (error) {
    return {
      ok: false,
      error: mapFirebaseAuthError(error, params.preferredLanguage),
    };
  }
}

export async function logoutAccount(): Promise<void> {
  try {
    await fetch("/api/auth/session", { method: "DELETE" });
  } finally {
    const auth = getFirebaseClientAuth();
    if (auth) {
      await signOut(auth).catch(() => undefined);
    }
  }
}

/**
 * Always returns neutral confirmation without exposing whether an account exists.
 */
export async function requestPasswordReset(
  email: string,
  locale: "es" | "en"
): Promise<{ ok: boolean; message: string }> {
  if (!isFirebaseClientConfigured()) {
    return {
      ok: false,
      message:
        locale === "es"
          ? "Firebase no está configurado todavía en .env.local."
          : "Firebase is not configured yet in .env.local.",
    };
  }

  const auth = getFirebaseClientAuth();
  if (!auth) {
    return {
      ok: false,
      message: "Firebase Auth client unavailable.",
    };
  }

  try {
    await sendPasswordResetEmail(auth, email.trim().toLowerCase());
  } catch {
    // Intentionally swallow user-not-found errors to prevent account enumeration
  }

  return {
    ok: true,
    message:
      locale === "es"
        ? "Si existe una cuenta asociada a este correo, recibirás instrucciones para restablecer tu contraseña."
        : "If an account exists for this email address, password reset instructions have been sent.",
  };
}
