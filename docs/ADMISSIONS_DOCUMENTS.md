# Admissions Document Management — Renacer Music Academy

## Supported Document Types
- `identity_document`
- `guardian_authorization`
- `music_certificate`
- `audition_recording`
- `additional_requested`

## Secure Private Backblaze B2 Upload Pipeline (Phase 11.1)
1. **Authorization & Initiation (`POST /api/admissions/documents/upload`)**:
   - Validates server-side session and caller authorization (Admin with `admissions:documents:manage`, owning Student, or explicitly verified Guardian via `isVerifiedGuardianForStudent`).
   - Enforces MIME allowlist, extension-to-MIME consistency, path-traversal rejection (`..`, `/`, `\`, `\0`), and size caps:
     - **Documents & Images (max 10 MB)**: PDF (`.pdf`), JPEG (`.jpg`, `.jpeg`), PNG (`.png`), WebP (`.webp`).
     - **Audition Audio & Video (max 25 MB)**: MP3 (`.mp3`), WAV (`.wav`), M4A (`.m4a`), MP4 (`.mp4`), WebM (`.webm`).
   - Generates a unique, non-overwritable B2 key (`admissions/{applicationId}/{documentId}/{nonce}-{safeFileName}`).
   - Creates a Firestore metadata record in `admissionDocuments` with `uploadStatus: "pending_upload"` and returns a short-lived (300s) AWS SigV4 presigned `PUT` URL signing `content-type;host`.
2. **Direct Private Transfer**:
   - Browser uploads binary content directly to Backblaze B2 using the temporary presigned `PUT` URL.
   - If the transfer fails or is cancelled, `DELETE /api/admissions/documents/upload` marks the record `uploadStatus: "abandoned"`.
3. **Server-Side Object Verification (`POST /api/admissions/documents/complete`)**:
   - Executes a server-signed AWS SigV4 `HEAD` request (`verifyB2ObjectExists`) against Backblaze B2.
   - Verifies HTTP 200 OK, non-empty size within policy limits, and compatible content type before marking `uploadStatus: "uploaded"` and storing `etag` + `verifiedSizeBytes`.
   - If B2 verification fails, the document is marked `uploadStatus: "upload_failed"` and never marked uploaded.
4. **Replacement & Review History Preservation**:
   - Replacing a `rejected` or `reupload_requested` document creates a new version (`version + 1`) with a new unique storage key and links `replacesDocumentId` / `replacedByDocumentId`, marking the old record `uploadStatus: "replaced"` while preserving its full `reviewHistory`.
5. **Temporary Signed Download (`GET /api/admin/admissions/documents?downloadDocumentId=...`)**:
   - Authorized staff receive a 300-second presigned `GET` URL only for verified uploaded objects. Raw B2 credentials and `storageKey` values are never exposed to the browser.
