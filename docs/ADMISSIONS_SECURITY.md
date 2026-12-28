# Admissions & Lifecycle Security — Renacer Music Academy

## RBAC & Permissions
- `admissions:read`, `admissions:manage`, `admissions:review`
- `admissions:decide` — strictly restricted to `super_admin`, `general_director`, and `academic_director`.
- `admissions:documents:manage`, `admissions:interviews:manage`
- `students:lifecycle:manage`, `guardians:manage`, `onboarding:manage`

## Firestore Security Rules
- All Phase 11 collections (`admissionDocuments`, `admissionReviews`, `admissionInterviews`, `admissionAuditions`, `admissionStatusHistory`, `enrollmentHistory`, `studentLifecycleEvents`, `guardianRelationships`, `studentOnboarding`, `admissionsSettings`) enforce `allow write: if false` so all mutations occur through authenticated server-side Firebase Admin routes.
- `admissionDocuments` restricts client reads to authorized administrators only.

## Public Endpoint Hardening (Phase 11.1)
- **Server-Side Rate Limiting** (`src/lib/admissions/public-security.ts`):
  - `POST /api/public/admissions/apply`: 5 requests / 15 minutes per hashed client IP (`429` + `Retry-After`).
  - `POST /api/public/admissions/status`: 12 requests / 15 minutes per hashed IP + 5 failed attempts / 15 minutes per IP+trackingCode (brute-force protection).
  - *Deployment note*: In multi-instance serverless deployments (Vercel), pair the built-in limiter with Vercel WAF / Upstash Redis for global distributed rate limiting.
- **Anti-Enumeration**:
  - Status lookups return an identical generic `404` message whether the tracking code does not exist, the email does not exist, or they do not match.
  - Status responses return only allowlisted non-sensitive fields (`trackingCode`, `programId`, `preferredModality`, `status`, `submittedAt`). Internal notes, reviewers, documents, and guardian PII are never returned.
- **Layered Anti-Abuse**:
  - Combines rate limiting, duplicate open-application blocking (`duplicateKey`), honeypot (`websiteHp`), and an optional server-side CAPTCHA hook (`ADMISSIONS_CAPTCHA_PROVIDER=turnstile|recaptcha` + `ADMISSIONS_CAPTCHA_SECRET_KEY`).
- **Safe Logging**:
  - Security events log hashed IP prefixes (`sha256` 16-hex) and event codes without raw emails, phone numbers, or personal data.

## Guardian & Storage Isolation
- Parent onboarding and document upload access require an explicitly verified `guardianRelationships` record (`verificationStatus === "verified"`). Email matching alone never grants access.
- Backblaze B2 credentials (`B2_KEY_ID`, `B2_APPLICATION_KEY`) remain strictly server-side; clients only receive temporary presigned URLs.
