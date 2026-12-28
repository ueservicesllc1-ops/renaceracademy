import { NextRequest, NextResponse } from "next/server";
import {
  checkPublicRateLimit,
  extractClientIp,
  logPublicSecurityEvent,
} from "@/lib/admissions/public-security";
import { lookupPublicCertificateByCode } from "@/lib/db/repositories/certificates.repository";

const VERIFY_IP_LIMIT = 15; // 15 lookups per 15 min per IP
const VERIFY_FAIL_LIMIT = 8; // 8 failed lookups per 15 min per IP
const VERIFY_WINDOW_MS = 15 * 60 * 1000;

const GENERIC_VERIFY_NOT_FOUND =
  "No official credential was found matching that verification code. Please check the code printed on the certificate.";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  const clientIp = extractClientIp(request.headers);

  const ipRate = checkPublicRateLimit({
    scope: "public_verify",
    identifier: clientIp,
    limit: VERIFY_IP_LIMIT,
    windowMs: VERIFY_WINDOW_MS,
  });
  if (!ipRate.allowed) {
    logPublicSecurityEvent({
      event: "rate_limit_exceeded",
      route: "/api/public/verify/[code]",
      clientIp,
    });
    return NextResponse.json(
      { error: "Too many verification requests. Please wait before trying again." },
      { status: 429, headers: { "Retry-After": String(ipRate.retryAfterSeconds) } }
    );
  }

  try {
    const { code } = await context.params;
    const normalized = decodeURIComponent(code ?? "").trim().toUpperCase();
    if (!/^RMA-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(normalized)) {
      return NextResponse.json(
        { error: GENERIC_VERIFY_NOT_FOUND },
        { status: 404 }
      );
    }

    const credential = await lookupPublicCertificateByCode(normalized);
    if (!credential) {
      const failRate = checkPublicRateLimit({
        scope: "public_verify_fail",
        identifier: clientIp,
        limit: VERIFY_FAIL_LIMIT,
        windowMs: VERIFY_WINDOW_MS,
      });
      if (!failRate.allowed) {
        logPublicSecurityEvent({
          event: "status_brute_force_blocked",
          route: "/api/public/verify/[code]",
          clientIp,
        });
        return NextResponse.json(
          { error: "Too many failed verification attempts. Please try again later." },
          { status: 429, headers: { "Retry-After": String(failRate.retryAfterSeconds) } }
        );
      }
      return NextResponse.json(
        { error: GENERIC_VERIFY_NOT_FOUND },
        { status: 404 }
      );
    }

    // Strictly allowlisted non-PII payload only
    return NextResponse.json({ credential });
  } catch {
    return NextResponse.json(
      { error: "Unable to verify credential at this time." },
      { status: 500 }
    );
  }
}
