import { NextRequest, NextResponse } from "next/server";
import { applicationStatusLookupSchema } from "@/lib/db/admissions-lifecycle-models";
import { lookupPublicApplicationStatus } from "@/lib/db/repositories/admissions-lifecycle.repository";
import {
  GENERIC_STATUS_NOT_FOUND_MESSAGE,
  checkPublicRateLimit,
  extractClientIp,
  logPublicSecurityEvent,
} from "@/lib/admissions/public-security";

const STATUS_IP_LIMIT = 12; // 12 lookups per 15 min per IP
const STATUS_FAIL_LIMIT = 5; // 5 failed lookups per 15 min per IP+trackingCode
const STATUS_WINDOW_MS = 15 * 60 * 1000;

export async function POST(request: NextRequest) {
  const clientIp = extractClientIp(request.headers);

  // 1. Server-side IP rate limit
  const ipRate = checkPublicRateLimit({
    scope: "admissions_status",
    identifier: clientIp,
    limit: STATUS_IP_LIMIT,
    windowMs: STATUS_WINDOW_MS,
  });
  if (!ipRate.allowed) {
    logPublicSecurityEvent({
      event: "rate_limit_exceeded",
      route: "/api/public/admissions/status",
      clientIp,
    });
    return NextResponse.json(
      { error: "Too many status requests. Please wait before trying again." },
      {
        status: 429,
        headers: { "Retry-After": String(ipRate.retryAfterSeconds) },
      }
    );
  }

  try {
    const rawBody = await request.json().catch(() => null);
    const parsed = applicationStatusLookupSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: GENERIC_STATUS_NOT_FOUND_MESSAGE },
        { status: 400 }
      );
    }

    const trackingNormalized = parsed.data.trackingCode.trim().toUpperCase();

    // 2. Brute-force protection per IP + tracking code
    const result = await lookupPublicApplicationStatus(
      trackingNormalized,
      parsed.data.email
    );

    if (!result) {
      const failRate = checkPublicRateLimit({
        scope: "admissions_status_fail",
        identifier: `${clientIp}:${trackingNormalized}`,
        limit: STATUS_FAIL_LIMIT,
        windowMs: STATUS_WINDOW_MS,
      });
      if (!failRate.allowed) {
        logPublicSecurityEvent({
          event: "status_brute_force_blocked",
          route: "/api/public/admissions/status",
          clientIp,
        });
        return NextResponse.json(
          { error: "Too many failed attempts. Please try again later." },
          {
            status: 429,
            headers: { "Retry-After": String(failRate.retryAfterSeconds) },
          }
        );
      }

      // Generic anti-enumeration response
      return NextResponse.json(
        { error: GENERIC_STATUS_NOT_FOUND_MESSAGE },
        { status: 404 }
      );
    }

    // Strict allowlisted non-sensitive fields only (no notes, reviewer, documents, or guardian PII)
    return NextResponse.json({
      application: {
        trackingCode: result.trackingCode,
        programId: result.programId,
        preferredModality: result.preferredModality,
        status: result.status,
        submittedAt: result.submittedAt,
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to process status request at this time." },
      { status: 500 }
    );
  }
}
