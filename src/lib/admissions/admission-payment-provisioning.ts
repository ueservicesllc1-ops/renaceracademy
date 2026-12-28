import crypto from "crypto";
import { getAdminAuth, getAdminDb } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { nowTimestamp } from "@/lib/firebase/timestamps";
import { getServerStripeEnv } from "@/lib/env";
import { sendEmailViaProvider } from "@/lib/communications/providers";
import { getApplicationById } from "@/lib/db/repositories/admissions-lifecycle.repository";
import { writeAuditLog } from "@/lib/db/repositories/audit-logs.repository";
import type { UserRole } from "@/lib/auth/roles";

function generateTemporaryPassword(): string {
  const letters = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const digits = "23456789";
  let code = "";
  for (let i = 0; i < 4; i++) {
    code += letters[crypto.randomInt(0, letters.length)];
  }
  let num = "";
  for (let i = 0; i < 4; i++) {
    num += digits[crypto.randomInt(0, digits.length)];
  }
  return `Renacer-${code}${num}!`;
}

function formatUsd(cents: number): string {
  return `$${(cents / 100).toFixed(2)} USD`;
}

/**
 * Approves an admission application, creates a Stripe Checkout Session for
 * Enrollment Fee (Matrícula) + First Month Tuition, stores the payment link,
 * and emails the applicant (via Gmail App Password SMTP or Resend).
 */
export async function approveApplicationAndSendPaymentLink(params: {
  applicationId: string;
  enrollmentFeeCents: number;
  firstMonthTuitionCents: number;
  origin: string;
  actorUid: string;
  actorRole: UserRole;
  notes?: string;
}): Promise<{
  applicationId: string;
  trackingCode: string;
  totalCents: number;
  checkoutUrl: string;
  stripeMode: "sandbox" | "live";
  emailSent: boolean;
  emailProvider: string;
  emailError?: string;
}> {
  const app = await getApplicationById(params.applicationId);
  if (!app) {
    throw new Error("Solicitud de admisión no encontrada.");
  }

  const stripeEnv = getServerStripeEnv();
  if (!stripeEnv.configured || !stripeEnv.config) {
    throw new Error(
      `Stripe no está configurado en el servidor (${stripeEnv.missing.join(", ")}).`
    );
  }

  const totalCents = params.enrollmentFeeCents + params.firstMonthTuitionCents;
  if (totalCents <= 0) {
    throw new Error("El monto total de matrícula y primer mes debe ser mayor a $0.");
  }

  const body = new URLSearchParams({
    mode: "payment",
    customer_email: app.email,
    success_url: `${params.origin}/admissions/application-status?paid=1&code=${encodeURIComponent(app.trackingCode)}`,
    cancel_url: `${params.origin}/admissions/application-status?cancelled=1&code=${encodeURIComponent(app.trackingCode)}`,
    "metadata[flow]": "admission_enrollment",
    "metadata[applicationId]": app.id,
    "metadata[trackingCode]": app.trackingCode,
    "metadata[enrollmentFeeCents]": String(params.enrollmentFeeCents),
    "metadata[firstMonthTuitionCents]": String(params.firstMonthTuitionCents),
  });

  let idx = 0;
  if (params.enrollmentFeeCents > 0) {
    body.set(`line_items[${idx}][price_data][currency]`, "usd");
    body.set(
      `line_items[${idx}][price_data][product_data][name]`,
      `Matrícula / Enrollment Fee — Renacer Music Academy (${app.programId})`
    );
    body.set(
      `line_items[${idx}][price_data][unit_amount]`,
      String(params.enrollmentFeeCents)
    );
    body.set(`line_items[${idx}][quantity]`, "1");
    idx += 1;
  }
  if (params.firstMonthTuitionCents > 0) {
    body.set(`line_items[${idx}][price_data][currency]`, "usd");
    body.set(
      `line_items[${idx}][price_data][product_data][name]`,
      `Primera Mensualidad / First Month Tuition — ${app.programId} (${app.preferredAcademicLevel})`
    );
    body.set(
      `line_items[${idx}][price_data][unit_amount]`,
      String(params.firstMonthTuitionCents)
    );
    body.set(`line_items[${idx}][quantity]`, "1");
  }

  const res = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${stripeEnv.config.secretKey}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: body.toString(),
  });
  const json = (await res.json()) as {
    id?: string;
    url?: string;
    error?: { message?: string };
  };
  if (!res.ok || !json.url) {
    throw new Error(
      json.error?.message ?? `Stripe rechazó la sesión de pago (HTTP ${res.status})`
    );
  }

  const db = getAdminDb();
  const now = nowTimestamp();
  await db
    .collection(COLLECTIONS.admissions)
    .doc(app.id)
    .update({
      status: "accepted",
      decisionNotes: params.notes ?? "Aprobado y enlace de pago enviado.",
      decisionByUid: params.actorUid,
      decisionAt: now,
      paymentLinkUrl: json.url,
      stripeCheckoutSessionId: json.id ?? null,
      initialEnrollmentFeeCents: params.enrollmentFeeCents,
      initialFirstMonthCents: params.firstMonthTuitionCents,
      initialPaymentStatus: "pending_payment",
      updatedAt: now,
    });

  await writeAuditLog({
    action: "admission.decided",
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    targetCollection: COLLECTIONS.admissions,
    targetId: app.id,
    summary: `Approved admission ${app.trackingCode} and issued Stripe payment link (${formatUsd(totalCents)})`,
    metadata: {
      trackingCode: app.trackingCode,
      enrollmentFeeCents: params.enrollmentFeeCents,
      firstMonthTuitionCents: params.firstMonthTuitionCents,
    },
  });

  const isEn = app.preferredLanguage === "en";
  const subject = isEn
    ? `Congratulations! Your Renacer Music Academy Application is Approved (${app.trackingCode})`
    : `¡Felicidades! Tu solicitud en Renacer Music Academy fue aprobada (${app.trackingCode})`;

  const textBody = isEn
    ? `Hello ${app.fullLegalName},\n\nYour application (${app.trackingCode}) for ${app.programId} has been APPROVED.\n\nTo complete your enrollment and receive your Student Portal login credentials, please complete your initial payment:\n- Enrollment Fee: ${formatUsd(params.enrollmentFeeCents)}\n- First Month Tuition: ${formatUsd(params.firstMonthTuitionCents)}\n- Total: ${formatUsd(totalCents)}\n\nPay securely here:\n${json.url}\n\nOnce your payment is confirmed, we will automatically email you your username and temporary password.\n\nRenacer Music Academy`
    : `Hola ${app.fullLegalName},\n\n¡Felicidades! Tu solicitud (${app.trackingCode}) para el programa ${app.programId} ha sido APROBADA.\n\nPara completar tu inscripción y recibir tus credenciales de acceso al Portal de Estudiantes, realiza tu pago inicial aquí:\n- Matrícula: ${formatUsd(params.enrollmentFeeCents)}\n- Primera mensualidad: ${formatUsd(params.firstMonthTuitionCents)}\n- Total: ${formatUsd(totalCents)}\n\nEnlace de pago seguro:\n${json.url}\n\nApenas se confirme el pago, recibirás automáticamente un correo con tu usuario y contraseña temporal.\n\nRenacer Music Academy`;

  const htmlBody = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #171717; background: #F7F5F0; padding: 28px; border: 1px solid #E7E5E0;">
      <p style="font-size: 11px; letter-spacing: 2px; text-transform: uppercase; color: #C5A46D; margin: 0 0 8px;">RENACER MUSIC ACADEMY</p>
      <h2 style="margin: 0 0 16px; font-weight: 600;">${
        isEn ? "Application Approved!" : "¡Tu Solicitud Fue Aprobada!"
      }</h2>
      <p>${
        isEn
          ? `Hello <strong>${app.fullLegalName}</strong>, your application (<strong>${app.trackingCode}</strong>) has been approved.`
          : `Hola <strong>${app.fullLegalName}</strong>, tu solicitud (<strong>${app.trackingCode}</strong>) ha sido aprobada.`
      }</p>
      <div style="background: #FFFFFF; border: 1px solid #E7E5E0; padding: 16px; margin: 18px 0;">
        <p style="margin: 4px 0;"><strong>${isEn ? "Enrollment Fee" : "Matrícula"}:</strong> ${formatUsd(params.enrollmentFeeCents)}</p>
        <p style="margin: 4px 0;"><strong>${isEn ? "First Month Tuition" : "Primera Mensualidad"}:</strong> ${formatUsd(params.firstMonthTuitionCents)}</p>
        <p style="margin: 8px 0 0; font-size: 16px;"><strong>Total: ${formatUsd(totalCents)}</strong></p>
      </div>
      <p style="margin: 22px 0;">
        <a href="${json.url}" style="display: inline-block; background: #171717; color: #FFFFFF; text-decoration: none; padding: 12px 24px; font-weight: 600;">
          ${isEn ? "Complete Enrollment Payment" : "Completar Pago de Inscripción"}
        </a>
      </p>
      <p style="font-size: 13px; color: #555555;">
        ${
          isEn
            ? "Once payment is confirmed, you will automatically receive your Student Portal email and temporary password."
            : "Una vez confirmado el pago, recibirás automáticamente tu correo con usuario y contraseña temporal para ingresar a tu portal."
        }
      </p>
    </div>
  `;

  const emailRes = await sendEmailViaProvider({
    to: app.email,
    subject,
    htmlBody,
    textBody,
    idempotencyKey: `admission-approved-${app.id}-${json.id ?? Date.now()}`,
  });

  return {
    applicationId: app.id,
    trackingCode: app.trackingCode,
    totalCents,
    checkoutUrl: json.url,
    stripeMode: stripeEnv.mode,
    emailSent: emailRes.accepted,
    emailProvider: emailRes.providerName,
    emailError: emailRes.error,
  };
}

/**
 * Idempotently provisions a Firebase Auth + Firestore student account upon
 * confirmed Stripe initial enrollment payment, sets `mustChangePassword: true`,
 * and emails the student their login email + temporary password.
 */
export async function provisionStudentAfterAdmissionPayment(params: {
  applicationId: string;
  stripeEventId: string;
  paymentIntentId: string;
  amountTotalCents: number;
  origin: string;
}): Promise<{
  duplicate: boolean;
  studentUid: string;
  emailSent: boolean;
  emailError?: string;
}> {
  const db = getAdminDb();
  const auth = getAdminAuth();
  const appRef = db.collection(COLLECTIONS.admissions).doc(params.applicationId);
  const appSnap = await appRef.get();
  if (!appSnap.exists) {
    throw new Error(`Application ${params.applicationId} not found`);
  }

  const raw = appSnap.data() ?? {};
  const existingUid =
    typeof raw.convertedStudentId === "string" ? raw.convertedStudentId : null;
  if (raw.initialPaymentStatus === "paid" && existingUid) {
    return { duplicate: true, studentUid: existingUid, emailSent: false };
  }

  const email = String(raw.email ?? "").trim().toLowerCase();
  const fullName = String(raw.fullLegalName ?? raw.applicantName ?? "Student").trim();
  const programId = String(raw.programId ?? "piano");
  const academicLevelId = String(raw.preferredAcademicLevel ?? "beginner");
  const modality = String(raw.preferredModality ?? raw.modality ?? "hybrid");
  const preferredLanguage = raw.preferredLanguage === "en" ? "en" : "es";
  const tempPassword = generateTemporaryPassword();

  // Create or update Firebase Auth user with temporary password
  let userRecord;
  try {
    userRecord = await auth.getUserByEmail(email);
    await auth.updateUser(userRecord.uid, {
      password: tempPassword,
      displayName: fullName,
      emailVerified: true,
    });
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
    role: "student",
    accountStatus: "active",
  });

  const now = nowTimestamp();
  const nameParts = fullName.split(/\s+/);
  const firstName = nameParts[0] || fullName;
  const lastName = nameParts.slice(1).join(" ") || "";

  await db.collection(COLLECTIONS.users).doc(userRecord.uid).set(
    {
      uid: userRecord.uid,
      fullName,
      email,
      phone: typeof raw.phone === "string" ? raw.phone : null,
      photoURL: null,
      role: "student",
      accountStatus: "active",
      preferredLanguage,
      emailVerified: true,
      mustChangePassword: true,
      createdAt: now,
      updatedAt: now,
      lastLoginAt: null,
    },
    { merge: true }
  );

  await db.collection(COLLECTIONS.students).doc(userRecord.uid).set(
    {
      id: userRecord.uid,
      userId: userRecord.uid,
      studentCode: `RMA-${userRecord.uid.slice(0, 6).toUpperCase()}`,
      firstName,
      lastName,
      fullName,
      email,
      phone: typeof raw.phone === "string" ? raw.phone : null,
      dateOfBirth: typeof raw.dateOfBirth === "string" ? raw.dateOfBirth : null,
      address: typeof raw.residentialAddress === "string" ? raw.residentialAddress : null,
      preferredLanguage,
      enrollmentStatus: "active",
      accountStatus: "active",
      academicProgramIds: [programId],
      currentAcademicLevel: academicLevelId,
      modality,
      parentIds: [],
      assignedTeacherIds: [],
      notes: "Auto-provisioned after Stripe enrollment payment confirmation.",
      enrollmentDate: new Date().toISOString().slice(0, 10),
      createdAt: now,
      updatedAt: now,
    },
    { merge: true }
  );

  const enrRef = db.collection(COLLECTIONS.enrollments).doc();
  await enrRef.set({
    studentId: userRecord.uid,
    programId,
    academicLevelId,
    modality,
    enrollmentDate: new Date().toISOString().slice(0, 10),
    academicPeriodId: null,
    enrollmentStatus: "active",
    paymentStatus: "paid",
    notes: `Initial enrollment paid via Stripe (${params.paymentIntentId})`,
    createdAt: now,
    updatedAt: now,
  });

  await appRef.update({
    status: "accepted",
    initialPaymentStatus: "paid",
    initialPaidAmountCents: params.amountTotalCents,
    stripePaymentIntentId: params.paymentIntentId,
    stripeWebhookEventId: params.stripeEventId,
    convertedStudentId: userRecord.uid,
    convertedEnrollmentId: enrRef.id,
    updatedAt: now,
  });

  // Never log temporary password in audit logs
  await writeAuditLog({
    action: "admission.converted_to_enrollment",
    actorUid: "system:stripe-webhook",
    actorRole: "system",
    targetCollection: COLLECTIONS.admissions,
    targetId: params.applicationId,
    summary: `Auto-provisioned student account after confirmed Stripe payment (${formatUsd(params.amountTotalCents)})`,
    metadata: {
      studentUid: userRecord.uid,
      enrollmentId: enrRef.id,
      stripeEventId: params.stripeEventId,
    },
  });

  const loginUrl = `${params.origin}/login`;
  const isEn = preferredLanguage === "en";
  const subject = isEn
    ? "Welcome to Renacer Music Academy — Your Student Portal Credentials"
    : "¡Bienvenido a Renacer Music Academy! — Tus Credenciales de Acceso";

  const textBody = isEn
    ? `Hello ${fullName},\n\nYour enrollment payment (${formatUsd(params.amountTotalCents)}) has been confirmed!\n\nHere are your credentials to access your Student Portal:\n- Login URL: ${loginUrl}\n- Username (Email): ${email}\n- Temporary Password: ${tempPassword}\n\nFor security, you will be prompted to change your password immediately after signing in.\n\nRenacer Music Academy`
    : `Hola ${fullName},\n\n¡Tu pago de inscripción (${formatUsd(params.amountTotalCents)}) ha sido confirmado con éxito!\n\nAquí tienes tus credenciales para ingresar a tu Portal de Estudiantes:\n- Enlace de acceso: ${loginUrl}\n- Usuario (Correo): ${email}\n- Contraseña temporal: ${tempPassword}\n\nPor seguridad, el sistema te pedirá cambiar tu contraseña apenas ingreses.\n\nRenacer Music Academy`;

  const htmlBody = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #171717; background: #F7F5F0; padding: 28px; border: 1px solid #E7E5E0;">
      <p style="font-size: 11px; letter-spacing: 2px; text-transform: uppercase; color: #C5A46D; margin: 0 0 8px;">RENACER MUSIC ACADEMY</p>
      <h2 style="margin: 0 0 16px; font-weight: 600;">${
        isEn ? "Welcome to Your Student Portal" : "¡Bienvenido a tu Portal Estudiantil!"
      }</h2>
      <p>${
        isEn
          ? `Hello <strong>${fullName}</strong>, your initial enrollment payment (${formatUsd(params.amountTotalCents)}) is confirmed.`
          : `Hola <strong>${fullName}</strong>, confirmamos tu pago inicial (${formatUsd(params.amountTotalCents)}).`
      }</p>
      <div style="background: #FFFFFF; border: 1px solid #E7E5E0; padding: 16px; margin: 18px 0;">
        <p style="margin: 4px 0;"><strong>${isEn ? "Username (Email)" : "Usuario (Correo)"}:</strong> ${email}</p>
        <p style="margin: 4px 0;"><strong>${isEn ? "Temporary Password" : "Contraseña Temporal"}:</strong> <code>${tempPassword}</code></p>
      </div>
      <p style="margin: 22px 0;">
        <a href="${loginUrl}" style="display: inline-block; background: #171717; color: #FFFFFF; text-decoration: none; padding: 12px 24px; font-weight: 600;">
          ${isEn ? "Sign In to Student Portal" : "Ingresar a Mi Portal"}
        </a>
      </p>
      <p style="font-size: 13px; color: #555555;">
        ${
          isEn
            ? "You will be asked to choose your personal password as soon as you sign in."
            : "Apenas ingreses, el sistema te pedirá cambiar tu contraseña temporal por una personal."
        }
      </p>
    </div>
  `;

  const emailRes = await sendEmailViaProvider({
    to: email,
    subject,
    htmlBody,
    textBody,
    idempotencyKey: `student-welcome-creds-${params.applicationId}-${params.stripeEventId}`,
  });

  return {
    duplicate: false,
    studentUid: userRecord.uid,
    emailSent: emailRes.accepted,
    emailError: emailRes.error,
  };
}
