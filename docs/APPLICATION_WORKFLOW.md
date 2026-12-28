# Admissions Application Workflow — Renacer Music Academy

## Lifecycle States
`draft` → `submitted` → `under_review` ↔ `information_requested` / `interview_scheduled` → `accepted` | `rejected` | `waitlisted` | `withdrawn` → `archived`.

## End-to-End Integration Flow (Verified in Phase 11.1)
1. **Public Submission (`/admissions/apply`)**: Validated via Zod, rate-limited, protected against duplicate open applications, enforces minor guardian consent (`< 18`), and never auto-creates Firebase Auth accounts.
2. **Status Tracking (`/admissions/application-status`)**: Rate-limited, brute-force protected, anti-enumeration generic responses exposing only non-sensitive status metadata.
3. **Administrative Review (`/admin/admissions/applications/[id]/review`)**: Every status transition is validated server-side against `ALLOWED_APPLICATION_TRANSITIONS` and logged in `admissionStatusHistory` and `auditLogs`.
4. **Private Document Upload & Verification**: Secure 3-step Backblaze B2 presigned PUT + server HEAD verification + document review with immutable `reviewHistory`.
5. **Interviews & Auditions**: Scheduled in `admissionInterviews` with program-configurable evaluation notes; final decisions require `admissions:decide`.
6. **Enrollment Conversion & Onboarding**: Accepted applications convert transactionally into Student, Enrollment (`pending`/`awaiting_payment`), Billing Account (`agreedPricingSnapshot`), and Onboarding checklist.
