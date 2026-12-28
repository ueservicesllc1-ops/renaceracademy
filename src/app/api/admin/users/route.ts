import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  AuthorizationError,
  checkUserPermission,
  requirePermission,
} from "@/lib/auth/server-auth";
import {
  OFFICIAL_ROLES,
  type AccountStatus,
  type UserRole,
} from "@/lib/auth/roles";
import { getAdminAuth, getAdminDb } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { nowTimestamp } from "@/lib/firebase/timestamps";
import { listUsers } from "@/lib/db/repositories/users.repository";
import { writeAuditLog } from "@/lib/db/repositories/audit-logs.repository";
import { sendEmailViaProvider } from "@/lib/communications/providers";
import { handleApiError } from "@/lib/api/error-response";

const createInstitutionalUserSchema = z.object({
  fullName: z.string().trim().min(2, "El nombre es obligatorio").max(120),
  email: z.string().trim().email("Correo inválido").toLowerCase(),
  phone: z.string().trim().max(30).optional().nullable(),
  role: z.enum(OFFICIAL_ROLES),
  preferredLanguage: z.enum(["es", "en"]).default("es"),
});

function generateTempPassword(): string {
  const letters = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const digits = "23456789";
  let a = "";
  let b = "";
  for (let i = 0; i < 4; i++) a += letters[crypto.randomInt(0, letters.length)];
  for (let i = 0; i < 4; i++) b += digits[crypto.randomInt(0, digits.length)];
  return `Renacer-${a}${b}!`;
}

export async function GET(request: Request) {
  try {
    await requirePermission("users:read");
    const { searchParams } = new URL(request.url);
    const result = await listUsers({
      search: searchParams.get("search") ?? undefined,
      role: (searchParams.get("role") as UserRole) || undefined,
      status: (searchParams.get("status") as AccountStatus) || undefined,
      limit: Number(searchParams.get("limit") || "20"),
      startAfterId: searchParams.get("cursor") || undefined,
    });

    // Live-sync emailVerified from Firebase Auth for the visible page (single batch call)
    if (result.items.length > 0) {
      const auth = getAdminAuth();
      const db = getAdminDb();
      const authBatch = await auth
        .getUsers(result.items.map((u) => ({ uid: u.uid })))
        .catch(() => null);
      if (authBatch) {
        const verifiedMap = new Map(
          authBatch.users.map((u) => [u.uid, Boolean(u.emailVerified)])
        );
        for (const item of result.items) {
          const authVerified = verifiedMap.get(item.uid);
          if (authVerified === true && !item.emailVerified) {
            item.emailVerified = true;
            await db
              .collection(COLLECTIONS.users)
              .doc(item.uid)
              .update({ emailVerified: true, updatedAt: nowTimestamp() })
              .catch(() => undefined);
          }
        }
      }
    }

    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error, "Failed to list institutional users");
  }
}

/**
 * POST /api/admin/users
 * Creates an institutional user (employee, director, coordinator, teacher, etc.)
 * with a server-generated temporary password, `mustChangePassword: true`,
 * custom claims, audit log, and welcome credentials email.
 */
export async function POST(request: NextRequest) {
  try {
    const actor = await requirePermission("users:write");
    const parsed = createInstitutionalUserSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Datos inválidos" },
        { status: 400 }
      );
    }

    const { fullName, email, phone, role, preferredLanguage } = parsed.data;
    const isPrivilegedRole =
      role === "super_admin" ||
      role === "general_director" ||
      role === "academic_director" ||
      role === "academic_coordinator" ||
      role === "admin_staff";

    if (
      isPrivilegedRole &&
      !checkUserPermission(actor, "users:manage_privileged_roles")
    ) {
      throw new AuthorizationError(
        "Solo el Super Administrador puede crear cuentas con roles administrativos.",
        403
      );
    }

    const auth = getAdminAuth();
    const db = getAdminDb();
    const tempPassword = generateTempPassword();

    let userRecord;
    try {
      await auth.getUserByEmail(email);
      return NextResponse.json(
        { error: `Ya existe una cuenta con el correo ${email}.` },
        { status: 409 }
      );
    } catch (err: unknown) {
      const code =
        typeof err === "object" && err !== null && "code" in err
          ? String((err as { code?: unknown }).code)
          : "";
      if (code !== "auth/user-not-found") throw err;
      userRecord = await auth.createUser({
        email,
        password: tempPassword,
        displayName: fullName,
        emailVerified: true,
      });
    }

    await auth.setCustomUserClaims(userRecord.uid, {
      role,
      accountStatus: "active",
    });

    const now = nowTimestamp();
    await db.collection(COLLECTIONS.users).doc(userRecord.uid).set({
      uid: userRecord.uid,
      fullName,
      email,
      phone: phone || null,
      photoURL: null,
      role,
      accountStatus: "active",
      preferredLanguage,
      emailVerified: true,
      mustChangePassword: true,
      createdAt: now,
      updatedAt: now,
      lastLoginAt: null,
    });

    await writeAuditLog({
      action: "user.created",
      actorUid: actor.uid,
      actorRole: actor.role,
      targetCollection: COLLECTIONS.users,
      targetId: userRecord.uid,
      summary: `Created institutional account ${email} with role ${role}`,
      metadata: { email, role },
    });

    const origin = process.env.NEXT_PUBLIC_SITE_URL || request.nextUrl.origin;
    const loginUrl = `${origin}/login`;
    const emailRes = await sendEmailViaProvider({
      to: email,
      subject: "Renacer Music Academy — Tu Cuenta Institucional",
      textBody: `Hola ${fullName},\n\nSe ha creado tu cuenta en Renacer Music Academy con rol: ${role}.\n\n- Enlace: ${loginUrl}\n- Usuario: ${email}\n- Contraseña temporal: ${tempPassword}\n\nPor seguridad, deberás cambiar tu contraseña al ingresar por primera vez.\n\nRenacer Music Academy`,
      htmlBody: `<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;background:#F7F5F0;color:#171717;border:1px solid #E7E5E0;"><p style="font-size:11px;letter-spacing:2px;color:#C5A46D;text-transform:uppercase;">RENACER MUSIC ACADEMY</p><h2>Bienvenido al Equipo</h2><p>Hola <strong>${fullName}</strong>, se ha creado tu cuenta institucional (rol: <strong>${role}</strong>).</p><div style="background:#fff;padding:14px;border:1px solid #E7E5E0;margin:16px 0;"><p style="margin:4px 0;"><strong>Usuario:</strong> ${email}</p><p style="margin:4px 0;"><strong>Contraseña temporal:</strong> <code>${tempPassword}</code></p></div><p><a href="${loginUrl}" style="display:inline-block;background:#171717;color:#fff;padding:12px 22px;text-decoration:none;font-weight:600;">Iniciar Sesión</a></p><p style="font-size:12px;color:#666;">Deberás cambiar tu contraseña temporal apenas ingreses.</p></div>`,
      idempotencyKey: `user-created-${userRecord.uid}`,
    });

    return NextResponse.json(
      {
        user: {
          uid: userRecord.uid,
          fullName,
          email,
          role,
          accountStatus: "active",
        },
        temporaryPassword: tempPassword,
        emailSent: emailRes.accepted,
        emailError: emailRes.error,
      },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error, "No se pudo crear el usuario");
  }
}
