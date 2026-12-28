import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth/server-auth";
import { getAdminAuth, getAdminDb } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { nowTimestamp } from "@/lib/firebase/timestamps";
import { getDashboardPathForRole } from "@/lib/auth/roles";
import { handleApiError } from "@/lib/api/error-response";

const changePasswordSchema = z.object({
  newPassword: z
    .string()
    .min(8, "La nueva contraseña debe tener al menos 8 caracteres")
    .max(128),
});

/**
 * POST /api/auth/complete-password-change
 * Updates the authenticated user's password via Firebase Admin SDK and clears
 * `mustChangePassword: false` so newly provisioned students can enter their dashboard.
 */
export async function POST(request: NextRequest) {
  try {
    const user = await requireAuth();
    const parsed = changePasswordSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Contraseña inválida" },
        { status: 400 }
      );
    }

    const auth = getAdminAuth();
    const db = getAdminDb();

    await auth.updateUser(user.uid, { password: parsed.data.newPassword });
    await db.collection(COLLECTIONS.users).doc(user.uid).update({
      mustChangePassword: false,
      updatedAt: nowTimestamp(),
    });

    return NextResponse.json({
      updated: true,
      redirectTo: getDashboardPathForRole(user.role),
    });
  } catch (error) {
    return handleApiError(error, "No se pudo actualizar la contraseña");
  }
}
