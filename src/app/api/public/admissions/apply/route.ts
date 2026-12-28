import { NextRequest, NextResponse } from "next/server";
import { publicApplicationSchema } from "@/lib/db/admissions-lifecycle-models";
import { submitPublicApplication } from "@/lib/db/repositories/admissions-lifecycle.repository";
import {
  checkPublicRateLimit,
  extractClientIp,
  logPublicSecurityEvent,
  verifyOptionalCaptchaToken,
} from "@/lib/admissions/public-security";

const APPLY_RATE_LIMIT = 5; // 5 applications per 15 minutes per IP
const APPLY_WINDOW_MS = 15 * 60 * 1000;

export async function POST(request: NextRequest) {
  const clientIp = extractClientIp(request.headers);

  // 1. Server-side rate limiting
  const rate = checkPublicRateLimit({
    scope: "admissions_apply",
    identifier: clientIp,
    limit: APPLY_RATE_LIMIT,
    windowMs: APPLY_WINDOW_MS,
  });
  if (!rate.allowed) {
    logPublicSecurityEvent({
      event: "rate_limit_exceeded",
      route: "/api/public/admissions/apply",
      clientIp,
    });
    return NextResponse.json(
      { error: "Too many requests. Please wait before submitting again." },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSeconds) },
      }
    );
  }

  try {
    const rawBody = await request.json().catch(() => null);
    if (!rawBody || typeof rawBody !== "object") {
      return NextResponse.json(
        { error: "Invalid request payload" },
        { status: 400 }
      );
    }

    // 2. Honeypot check (never rely exclusively on honeypot; paired with rate limit + optional CAPTCHA)
    if (
      typeof (rawBody as Record<string, unknown>).websiteHp === "string" &&
      String((rawBody as Record<string, unknown>).websiteHp).trim().length > 0
    ) {
      logPublicSecurityEvent({
        event: "honeypot_triggered",
        route: "/api/public/admissions/apply",
        clientIp,
      });
      return NextResponse.json(
        { error: "Unable to process submission" },
        { status: 400 }
      );
    }

    const parsed = publicApplicationSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid application data" },
        { status: 400 }
      );
    }

    // 3. Optional CAPTCHA verification when configured
    const captcha = await verifyOptionalCaptchaToken({
      token: parsed.data.captchaToken,
      remoteIp: clientIp,
    });
    if (captcha.required && !captcha.verified) {
      logPublicSecurityEvent({
        event: "captcha_failed",
        route: "/api/public/admissions/apply",
        clientIp,
        detail: captcha.provider,
      });
      return NextResponse.json(
        { error: captcha.error ?? "Security verification failed" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const created = await submitPublicApplication({
      fullLegalName: d.fullLegalName,
      preferredName: d.preferredName,
      dateOfBirth: d.dateOfBirth,
      email: d.email,
      phone: d.phone,
      residentialAddress: d.residentialAddress,
      country: d.country,
      preferredLanguage: d.preferredLanguage,
      programId: d.programId,
      instrumentOrSpecialization: d.instrumentOrSpecialization,
      preferredModality: d.preferredModality,
      preferredAcademicLevel: d.preferredAcademicLevel,
      previousMusicalExperience: d.previousMusicalExperience,
      musicalGoals: d.musicalGoals,
      preferredSchedule: d.preferredSchedule,
      additionalComments: d.additionalComments,
      guardianFullName: d.guardianFullName,
      guardianEmail: d.guardianEmail,
      guardianPhone: d.guardianPhone,
      guardianRelationship: d.guardianRelationship,
      guardianConsent: d.guardianConsent,
    });

    return NextResponse.json(
      {
        trackingCode: created.trackingCode,
        status: created.status,
        submittedAt: created.submittedAt,
      },
      { status: 201 }
    );
  } catch (error) {
    const msg =
      error instanceof Error
        ? error.message
        : "Could not submit admissions application";
    const isDuplicate = msg.toLowerCase().includes("already exists");
    if (isDuplicate) {
      logPublicSecurityEvent({
        event: "duplicate_application_blocked",
        route: "/api/public/admissions/apply",
        clientIp,
      });
    }
    return NextResponse.json(
      {
        error: isDuplicate
          ? "An active application for this program is already on file. Use the Application Status portal to check its progress."
          : msg,
      },
      { status: isDuplicate ? 409 : 400 }
    );
  }
}
