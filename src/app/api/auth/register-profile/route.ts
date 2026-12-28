import { NextResponse } from "next/server";
import { getAdminAuth, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { registerProfileSyncSchema } from "@/lib/db/models";
import {
  createPublicUserProfile,
  getUserByUid,
} from "@/lib/db/repositories/users.repository";
import { createInitialStudentProfile } from "@/lib/db/repositories/students.repository";
import { createInitialParentProfile } from "@/lib/db/repositories/parents.repository";
import { createSessionCookieFromIdToken } from "@/lib/auth/session";
import { getDashboardPathForRole } from "@/lib/auth/roles";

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
    if (!idToken) {
      return NextResponse.json(
        { error: "Missing Firebase ID token", code: "MISSING_TOKEN" },
        { status: 400 }
      );
    }

    const parsed = registerProfileSyncSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid registration profile fields",
          details: parsed.error.flatten().fieldErrors,
          code: "INVALID_INPUT",
        },
        { status: 400 }
      );
    }

    const decoded = await getAdminAuth().verifyIdToken(idToken, true);
    const existing = await getUserByUid(decoded.uid);

    const user =
      existing ??
      (await createPublicUserProfile({
        uid: decoded.uid,
        fullName: parsed.data.fullName,
        email: decoded.email ?? "",
        phone: parsed.data.phone ?? null,
        role: parsed.data.accountType,
        preferredLanguage: parsed.data.preferredLanguage,
        emailVerified: Boolean(decoded.email_verified),
      }));

    if (!existing) {
      if (parsed.data.accountType === "parent") {
        await createInitialParentProfile(decoded.uid);
      } else {
        await createInitialStudentProfile(decoded.uid);
      }
    }

    await createSessionCookieFromIdToken(idToken, true);

    return NextResponse.json({
      user,
      redirectTo: getDashboardPathForRole(user.role),
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to register user profile";
    return NextResponse.json(
      { error: message, code: "REGISTER_PROFILE_ERROR" },
      { status: 400 }
    );
  }
}
