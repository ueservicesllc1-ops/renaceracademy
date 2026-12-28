# Authentication & Session Management — RENACER MUSIC ACADEMY

## 1. Authentication Lifecycle

### Registration (`/register`)
1. Client validates form inputs via `registerInputSchema` (strictly restricting `accountType` to `"student"` or `"parent"`).
2. Firebase Web SDK creates the Auth user (`createUserWithEmailAndPassword`), sets `displayName`, and dispatches `sendEmailVerification`.
3. Client sends the fresh Firebase ID token to `POST /api/auth/register-profile`.
4. Server verifies the ID token via Firebase Admin SDK, creates `users/{uid}` and an initial `students/{uid}` or `parents/{uid}` profile, assigns custom claims (`role`, `accountStatus: "active"`), writes a `user.created` audit log, and sets an HTTP-only session cookie (`__renacer_session`).
5. User is redirected to their authorized portal (`/student` or `/parent`).

### Login (`/login`)
1. Client configures persistence (`browserLocalPersistence` if Remember Session is checked, otherwise `browserSessionPersistence`) and signs in via `signInWithEmailAndPassword`.
2. Client exchanges the verified ID token at `POST /api/auth/session`.
3. Server loads the authoritative Firestore `users/{uid}` document, verifies `accountStatus` (rejecting `suspended` or `disabled` accounts with HTTP `403`), updates `lastLoginAt` and `emailVerified`, sets the HTTP-only session cookie, and returns `{ user, redirectTo }`.

### Logout
1. `logoutAccount()` calls `DELETE /api/auth/session` to clear the HTTP-only cookie and signs out the Firebase Web SDK client.

### Password Recovery
1. `requestPasswordReset()` invokes `sendPasswordResetEmail` and always returns a neutral confirmation message to prevent account enumeration.

## 2. Session Cookie Security
- Stored in an **HTTP-only** cookie (`__renacer_session`), `SameSite=Lax`, `Secure` in production (`src/lib/auth/session.ts`).
- Privileged tokens are never stored in `localStorage`.
- `verifyServerSession()` checks revocation (`verifySessionCookie(cookie, true)`), ensuring suspended or revoked users lose access immediately.
