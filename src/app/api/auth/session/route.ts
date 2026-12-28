import { NextResponse } from "next/server";
import { getAdminAuth, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import {
  getUserByUid,
  syncUserLoginMetadata,
} from "@/lib/db/repositories/users.repository";
import {
  clearSessionCookie,
  createSessionCookieFromIdToken,
} from "@/lib/auth/session";
import {
  getDashboardPathForRole,
  isAccountAccessible,
} from "@/lib/auth/roles";

export async function POST(request: Request) {
  if (!isFirebaseAdminConfigured()) {
    return NextResponse.json(
      {
        error:
          "Firebase Admin SDK is not configured on this server. Configure environment variables in .env.local.",
        code: "FIREBASE_NOT_CONFIGURED",
      },
      { status: 503 }
    );
  }

  try {
    const body = await request.json();
    const idToken = typeof body?.idToken === "string" ? body.idToken : "";
    const rememberMe = body?.rememberMe !== false;

    if (!idToken) {
      return NextResponse.json(
        { error: "Missing Firebase ID token", code: "MISSING_TOKEN" },
        { status: 400 }
      );
    }

    const decoded = await getAdminAuth().verifyIdToken(idToken, true);
    const user = await getUserByUid(decoded.uid);

    if (!user) {
      return NextResponse.json(
        {
          error:
            "Account profile not found in institutional directory. Please contact administration.",
          code: "PROFILE_NOT_FOUND",
        },
        { status: 403 }
      );
    }

    if (!isAccountAccessible(user.accountStatus)) {
      await clearSessionCookie();
      return NextResponse.json(
        {
          error: `Account access is restricted (${user.accountStatus}). Contact administration.`,
          code: `ACCOUNT_${user.accountStatus.toUpperCase()}`,
        },
        { status: 403 }
      );
    }

    const isEmailVerified = Boolean(
      decoded.email_verified || user.emailVerified
    );

    await syncUserLoginMetadata({
      uid: user.uid,
      emailVerified: isEmailVerified,
    });

    await createSessionCookieFromIdToken(idToken, rememberMe);

    return NextResponse.json({
      user: { ...user, emailVerified: isEmailVerified },
      redirectTo: user.mustChangePassword
        ? "/change-password"
        : getDashboardPathForRole(user.role),
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Authentication failed";
    return NextResponse.json(
      { error: message, code: "SESSION_CREATE_FAILED" },
      { status: 401 }
    );
  }
}

export async function DELETE() {
  await clearSessionCookie();
  return NextResponse.json({ signedOut: true });
}
