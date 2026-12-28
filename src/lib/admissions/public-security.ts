import crypto from "crypto";

export interface RateLimitDecision {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
  limit: number;
}

interface BucketState {
  count: number;
  resetAtMs: number;
}

const RATE_LIMIT_BUCKETS = new Map<string, BucketState>();
const MAX_BUCKETS = 5000;

function pruneExpiredBuckets(nowMs: number) {
  if (RATE_LIMIT_BUCKETS.size < MAX_BUCKETS) return;
  for (const [k, v] of RATE_LIMIT_BUCKETS.entries()) {
    if (v.resetAtMs <= nowMs) {
      RATE_LIMIT_BUCKETS.delete(k);
    }
  }
}

/**
 * Hashes client identifiers (IP, email, tracking code) so rate-limit keys and security logs
 * never store or print raw PII.
 */
export function hashSecurityIdentifier(value: string): string {
  return crypto
    .createHash("sha256")
    .update(value.trim().toLowerCase(), "utf8")
    .digest("hex")
    .slice(0, 16);
}

/**
 * Extracts a normalized client IP from reverse-proxy headers (Vercel / Cloudflare / standard).
 */
export function extractClientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "unknown";
}

/**
 * Fixed-window server-side rate limiter.
 * Note: In multi-instance serverless deployments, pair with edge WAF or distributed Redis store.
 */
export function checkPublicRateLimit(params: {
  scope:
    | "admissions_apply"
    | "admissions_status"
    | "admissions_status_fail"
    | "public_verify"
    | "public_verify_fail";
  identifier: string;
  limit: number;
  windowMs: number;
  nowMs?: number;
}): RateLimitDecision {
  const nowMs = params.nowMs ?? Date.now();
  pruneExpiredBuckets(nowMs);

  const key = `${params.scope}:${hashSecurityIdentifier(params.identifier)}`;
  const existing = RATE_LIMIT_BUCKETS.get(key);

  if (!existing || existing.resetAtMs <= nowMs) {
    RATE_LIMIT_BUCKETS.set(key, {
      count: 1,
      resetAtMs: nowMs + params.windowMs,
    });
    return {
      allowed: true,
      remaining: Math.max(params.limit - 1, 0),
      retryAfterSeconds: Math.ceil(params.windowMs / 1000),
      limit: params.limit,
    };
  }

  if (existing.count >= params.limit) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(
        Math.ceil((existing.resetAtMs - nowMs) / 1000),
        1
      ),
      limit: params.limit,
    };
  }

  existing.count += 1;
  RATE_LIMIT_BUCKETS.set(key, existing);
  return {
    allowed: true,
    remaining: Math.max(params.limit - existing.count, 0),
    retryAfterSeconds: Math.max(
      Math.ceil((existing.resetAtMs - nowMs) / 1000),
      1
    ),
    limit: params.limit,
  };
}

/**
 * Resets in-memory rate-limit buckets (for automated unit tests only).
 */
export function resetPublicRateLimitStore(): void {
  RATE_LIMIT_BUCKETS.clear();
}

export interface CaptchaVerificationResult {
  required: boolean;
  verified: boolean;
  provider: "turnstile" | "recaptcha" | "none";
  error?: string;
}

/**
 * Optional server-side CAPTCHA verification.
 * Remains disabled unless ADMISSIONS_CAPTCHA_PROVIDER and ADMISSIONS_CAPTCHA_SECRET_KEY are configured.
 */
export async function verifyOptionalCaptchaToken(params: {
  token?: string;
  remoteIp?: string;
  fetchImpl?: typeof fetch;
}): Promise<CaptchaVerificationResult> {
  const rawProvider = (
    process.env.ADMISSIONS_CAPTCHA_PROVIDER ?? "none"
  ).toLowerCase();
  const secret = process.env.ADMISSIONS_CAPTCHA_SECRET_KEY ?? "";

  if (
    (rawProvider !== "turnstile" && rawProvider !== "recaptcha") ||
    !secret
  ) {
    return { required: false, verified: true, provider: "none" };
  }

  const provider = rawProvider as "turnstile" | "recaptcha";
  if (!params.token || params.token.trim().length < 10) {
    return {
      required: true,
      verified: false,
      provider,
      error: "Verification challenge token is required",
    };
  }

  const endpoint =
    provider === "turnstile"
      ? "https://challenges.cloudflare.com/turnstile/v0/siteverify"
      : "https://www.google.com/recaptcha/api/siteverify";

  const fetcher = params.fetchImpl ?? fetch;
  try {
    const body = new URLSearchParams({
      secret,
      response: params.token.trim(),
      ...(params.remoteIp && params.remoteIp !== "unknown"
        ? { remoteip: params.remoteIp }
        : {}),
    });

    const res = await fetcher(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
    });

    if (!res.ok) {
      return {
        required: true,
        verified: false,
        provider,
        error: "Verification challenge service unavailable",
      };
    }

    const data = (await res.json()) as { success?: boolean };
    return {
      required: true,
      verified: Boolean(data.success),
      provider,
      error: data.success ? undefined : "Verification challenge failed",
    };
  } catch {
    return {
      required: true,
      verified: false,
      provider,
      error: "Unable to verify challenge token",
    };
  }
}

/**
 * Generic anti-enumeration error message for public application status lookups.
 * Identical whether the tracking code does not exist, the email does not exist, or they do not match.
 */
export const GENERIC_STATUS_NOT_FOUND_MESSAGE =
  "No matching application was found for the information provided. Please verify your tracking code and email address.";

/**
 * Safe non-PII security event logger for public endpoints.
 */
export function logPublicSecurityEvent(params: {
  event:
    | "rate_limit_exceeded"
    | "honeypot_triggered"
    | "captcha_failed"
    | "status_brute_force_blocked"
    | "duplicate_application_blocked";
  route: string;
  clientIp: string;
  detail?: string;
}): void {
  const ipHash = hashSecurityIdentifier(params.clientIp);
  console.warn(
    `[admissions-security] event=${params.event} route=${params.route} ipHash=${ipHash}${
      params.detail ? ` detail=${params.detail}` : ""
    }`
  );
}
