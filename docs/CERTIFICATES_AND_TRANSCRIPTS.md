# Institutional Certificates, Academic Transcripts & Credential Verification (Phase 14)

## 1. Firestore Schema Impact (Zero New Top-Level Collections)
- **`certificates`** *(activated from existing Phase 03 reservation in `src/lib/firebase/collections.ts`)*: Stores immutable credential snapshots (`CertificateSnapshotV1`), unique 60-bit verification codes, server-generated SHA-256 `integrityHash`, revocation/supersession pointers, and audit attribution.
- **`institutionConfig/certificatePolicy`**: Stores authorized institutional signatories (bilingual ES/EN titles), seal text, and the configurable `financialClearancePolicy` (`none` | `warn_admin` | `require_director_override`), following the exact singleton convention of `institutionConfig/default` and `institutionConfig/gradingPolicy`.

## 2. Five Institutional Credential Categories
1. `level_completion_certificate` — Official completion of an academic level (`initiation` → `specialization`) within one of the 6 official programs; requires program enrollment + approved level progression or published passing final gradebook.
2. `digital_course_certificate` — Completion of a Renacer Music Campus digital course (`studentCourseProgress.isCompleted === true`); explicitly labeled as distinct from official level completion and full program diplomas.
3. `program_graduation_diploma` — Official graduation from a complete music program; requires `graduated` or `alumni` lifecycle status + terminal level approval.
4. `participation_certificate` — Active or historical enrollment/class participation recognition.
5. `academic_excellence_recognition` — Special institutional honors backed by published academic achievement or explicit bilingual recognition notes.

*Governance*: No certificate is ever auto-issued. Issuance and revocation require `certificates:issue` / `certificates:revoke` (`super_admin`, `general_director`, or `academic_director`).

## 3. Cryptographic Integrity & QR Verification
- `serializeCanonicalSnapshot` normalizes all snapshot strings (UTF-8 NFC) in deterministic alphabetical key order before computing server-side SHA-256 (`computeSnapshotIntegrityHash`).
- `verifySnapshotIntegrityHash` uses `crypto.timingSafeEqual` on every verification lookup to detect any silent modification.
- `generateVerificationCode` produces a 60-bit Base32 code (`RMA-XXXX-XXXX-XXXX`, unambiguous alphabet).
- `generateQrMatrix` generates a standards-compliant ISO/IEC 18004 Version 4-L inline SVG QR code encoding **only** the canonical HTTPS URL (`https://<SITE_URL>/verify/<CODE>`), with zero external QR API calls and zero student PII.

## 4. Official Bilingual Academic Transcripts
- Server-assembled via `buildStudentOfficialTranscript` (`/api/admin/students/[id]/transcript`, `/api/student/transcript`, `/api/parent/children/[studentId]/documents`).
- Includes **only** `published` assessment results (`privateTeacherNotes` strictly stripped), gradebook summaries (explicitly keeping incomplete gradebooks as `null` / `"In Progress"` rather than `0%`), competency evaluations, attendance summaries, progression history, and `valid` issued certificates.
- Never modifies historical records and remains strictly decoupled from financial balances.

## 5. Public Verification Privacy (`/verify` & `/verify/[code]`)
- `GET /api/public/verify/[code]` enforces IP rate limiting (`15 req / 15 min`), failure throttling (`8 / 15 min`), generic `404` anti-enumeration responses, and returns **only** non-PII allowlisted credential fields (no email, phone, DOB, address, grades, attendance, financial balances, internal teacher notes, internal document IDs, or B2 storage keys).
