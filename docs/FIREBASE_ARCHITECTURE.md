# Firebase Architecture — RENACER MUSIC ACADEMY

## 1. Strict Client vs. Server Separation

| Layer | File | SDK | Credentials | Usage |
| --- | --- | --- | --- | --- |
| **Client** | `src/lib/firebase/client.ts` | Modular Firebase Web SDK (`firebase/app`, `firebase/auth`, `firebase/firestore`) | `NEXT_PUBLIC_FIREBASE_*` | Email/password sign-in, registration, password reset, email verification |
| **Server** | `src/lib/firebase/admin.ts` | Firebase Admin SDK (`firebase-admin/app`, `firebase-admin/auth`, `firebase-admin/firestore`) | `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` | Verifying ID tokens, minting/verifying HTTP-only session cookies, setting custom claims, writing authoritative Firestore profiles and audit logs |

Administrative credentials are never imported in client components or exposed to the browser bundle.

## 2. Firebase Console Setup Checklist
1. Create a Firebase project (separate projects recommended for Development and Production).
2. Enable **Authentication -> Sign-in method -> Email/Password**.
3. Create a **Cloud Firestore** database in production mode.
4. Register a **Web App** in Project Settings and copy `NEXT_PUBLIC_FIREBASE_*` keys into `.env.local`.
5. Generate a **Service Account** private key in Project Settings -> Service Accounts and store `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, and `FIREBASE_PRIVATE_KEY` in server environment variables.
6. Deploy `firestore.rules` and `firestore.indexes.json` using `firebase deploy --only firestore`.
