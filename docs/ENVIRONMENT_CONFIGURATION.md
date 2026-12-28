# Environment Configuration — RENACER MUSIC ACADEMY

Environment validation is centralized in `src/lib/env.ts` using Zod schemas. Template values are provided in `.env.example`. `.env.local` is ignored by `.gitignore`.

## Required Variables

### Client-Side (Browser-Safe)
- `NEXT_PUBLIC_FIREBASE_API_KEY`
- `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`
- `NEXT_PUBLIC_FIREBASE_PROJECT_ID`
- `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`
- `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`
- `NEXT_PUBLIC_FIREBASE_APP_ID`

### Server-Side (Private — Never Prefix with `NEXT_PUBLIC_`)
- `FIREBASE_PROJECT_ID`
- `FIREBASE_CLIENT_EMAIL`
- `FIREBASE_PRIVATE_KEY` (service account private key with `\n` line breaks)

### Optional Local Emulator Variables (Ignored in `NODE_ENV=production`)
- `NEXT_PUBLIC_USE_FIREBASE_EMULATORS=true`
- `NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099`
- `NEXT_PUBLIC_FIRESTORE_EMULATOR_HOST=127.0.0.1:8080`
- `FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099`
- `FIRESTORE_EMULATOR_HOST=127.0.0.1:8080`

### Session Configuration
- `SESSION_COOKIE_NAME` (default `__renacer_session`)
- `SESSION_MAX_AGE_DAYS` (default `5`, clamped to `1–14`)

### Backblaze B2 Object Storage (Server-Side Private)
- `B2_BUCKET_NAME`, `B2_BUCKET_ID`, `B2_REGION`, `B2_ENDPOINT`
- `B2_KEY_ID`, `B2_KEY_NAME`, `B2_APPLICATION_KEY` (server-only, never `NEXT_PUBLIC_`)
- `NEXT_PUBLIC_MEDIA_BASE_URL` (optional public CDN/bucket base URL for public assets)
