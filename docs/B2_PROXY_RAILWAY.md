# Backblaze B2 Proxy Gateway — Railway Deployment Architecture

## 1. Overview

Renacer Music Academy routes **all private media uploads, downloads, and streaming audio/video playback** through authenticated, same-origin Next.js App Router endpoints deployed on **Railway**:

```
Browser (Same-Origin) ──► Renacer Music Academy API (Railway, Node.js Runtime) ──► Backblaze B2 (S3-Compatible Private API)
```

The browser never communicates directly with `https://s3.us-east-005.backblazeb2.com` for private application files, eliminating dependency on Backblaze B2 browser CORS rules while preserving strict server-side Firebase session authentication, RBAC, guardian verification, and responsible-payer checks on every request.

---

## 2. Endpoints Implemented

All proxy endpoints explicitly declare `export const runtime = "nodejs"` and `export const dynamic = "force-dynamic"`.

### Upload Endpoints (Streaming Single-Part + S3 Multipart + HEAD Verification)
| Endpoint | Purpose | Authorization | Size / Policy |
|---|---|---|---|
| `POST /api/media/campus/upload` | Music Campus lessons, backing tracks, sheet music, student practical audio/video submissions | `campus_media:upload`; students restricted to `assignment_submission`; teachers restricted to assigned courses | Up to 250 MB audio/video; 25 MB documents; magic-byte verified |
| `POST /api/media/admissions/upload` | Admissions & onboarding documents (ID, guardian authorization, certificates, audition recordings) | `admissions:documents:manage`, student own record, or explicitly verified guardian | 10 MB PDF/image; 25 MB audio/video; magic-byte verified |
| `POST /api/media/finance/zelle-proof` | Zelle payment receipt proofs | Finance admin, invoice student owner, or **responsible-payer parent only** | 10 MB PDF/JPEG/PNG/WebP; magic-byte verified |

### Download & Streaming Playback Endpoints (`GET` & `HEAD`, HTTP `206 Partial Content`)
| Endpoint | Purpose | Authorization |
|---|---|---|
| `GET/HEAD /api/media/campus/[assetId]` | `MusicCampusPlayer` audio/video playback, seeking, backing-track sync, PDF/sheet music | `campus_media:read` + strict cross-student isolation on `assignment_submission` |
| `GET/HEAD /api/media/admissions/[documentId]` | Admissions document review & audition playback | `admissions:documents:manage`, owning student, or verified guardian |
| `GET/HEAD /api/media/academic-resources/[id]` | Private academic resource library downloads & playback | `canUserAccessResource` (enrolled program / assigned program / admin) |
| `GET/HEAD /api/media/lessons/[courseId]/[lessonId]/[kind]` | LMS lesson `video` / `audio` streaming | `courses:read` + `canUserAccessCourse` + published check for students |
| `GET/HEAD /api/media/finance/zelle-proof/[submissionId]` | Zelle payment receipt viewing | Finance admin, invoice student owner, or **responsible-payer parent only** |

---

## 3. Streaming, Multipart & Memory Safety (Railway Considerations)

- **Zero Full-File Buffering:** Downloads pipe the upstream Backblaze B2 `ReadableStream` directly to the client response. Uploads ≤ 10 MB stream directly via SigV4 `PUT` (`duplex: "half"`, `UNSIGNED-PAYLOAD`).
- **S3 Multipart for Large Media (> 10 MB):** Files above 10 MB (or unknown length) automatically use S3 Multipart Upload (`CreateMultipartUpload` → 5 MB `UploadPart` chunks → `CompleteMultipartUpload`), bounding per-upload server RAM to ~5–10 MB regardless of file size.
- **Automatic Cleanup:** Any mid-stream error, client disconnect (`AbortSignal`), or size overflow triggers `AbortMultipartUpload` immediately.
- **HTTP Range Support:** Full `Range` forwarding (`206 Partial Content`, `Content-Range`, `Accept-Ranges: bytes`, `Content-Length`, malformed `416`) ensures instant seeking, A–B repeat, and backing-track synchronization in `MusicCampusPlayer`.
- **Railway Memory & Timeout Sizing:**
  - Recommended minimum Railway service allocation: **1 GB RAM / 1 vCPU** (supports concurrent 5 MB multipart uploads + multiple simultaneous audio/video streams).
  - Railway HTTP proxy supports long-lived streaming requests (unlike serverless 10–60 s caps); however, set reasonable upload limits (250 MB max campus video, 25 MB admissions recordings, 10 MB documents/receipts) and avoid assuming unlimited concurrent connections.

---

## 4. Required Railway Environment Variables

Configure these **server-only** variables in Railway (never prefix B2 credentials with `NEXT_PUBLIC_`):

- `B2_BUCKET_NAME=renaceracademy`
- `B2_BUCKET_ID=<your-bucket-id>`
- `B2_REGION=us-east-005`
- `B2_ENDPOINT=https://s3.us-east-005.backblazeb2.com`
- `B2_KEY_ID=<server-only-key-id>`
- `B2_APPLICATION_KEY=<server-only-application-key>`
- Standard Firebase Client + Firebase Admin (`FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`) and `NEXT_PUBLIC_SITE_URL` variables.

---

## 5. Backblaze B2 CORS Independence

Because every private upload, download, and media playback request now flows **same-origin** (`Browser → Railway API → Backblaze B2`):
- **Browser-direct B2 uploads are no longer required.**
- **Browser-direct B2 downloads and playback are no longer required.**
- **The Backblaze B2 bucket CORS rule can remain disabled** for all private application media operations. Keep the bucket private (or never expose private object keys to the browser).

---

## 6. Deployment & Live Verification Steps

1. Deploy the Next.js application to Railway with the server-only `B2_*` and `FIREBASE_*` environment variables configured.
2. Verify `GET /api/media/campus/<invalid>` returns `401` when unauthenticated.
3. Sign in as a Teacher/Admin and upload a test MP3/PDF via `CampusMediaUploadWidget` → confirm Network tab shows `POST /api/media/campus/upload` (`201`) and **zero** requests to `backblazeb2.com`.
4. Play the uploaded audio/video in `MusicCampusPlayer` → confirm Network tab shows `GET /api/media/campus/<assetId>` returning `206 Partial Content` with `Accept-Ranges: bytes` and seeking works smoothly.
5. Sign in as Student B and attempt `GET /api/media/campus/<student-A-submission-id>` → confirm `403 Forbidden`.
6. Sign in as a non-payer parent and attempt `GET /api/media/finance/zelle-proof/<submissionId>` → confirm `403 Forbidden`.
