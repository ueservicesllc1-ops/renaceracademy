# Development Setup & Emulators — RENACER MUSIC ACADEMY

## 1. Local Installation
```bash
npm install
cp .env.example .env.local
```

## 2. Running with Firebase Emulator Suite (Recommended for Local Dev)
Prerequisites: Node.js, Java JDK (required by Firestore Emulator), and `firebase-tools` (`npm i -g firebase-tools`).

1. Set `NEXT_PUBLIC_USE_FIREBASE_EMULATORS=true`, `FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099`, and `FIRESTORE_EMULATOR_HOST=127.0.0.1:8080` in `.env.local`.
2. Start the emulators defined in `firebase.json`:
   ```bash
   firebase emulators:start
   ```
3. Seed the development catalog (6 departments, 5 academic levels, 6 initial programs, institutional config):
   ```bash
   npm run seed:dev
   ```
4. Start Next.js:
   ```bash
   npm run dev
   ```

## 3. One-Time Super Administrator Provisioning
Never hardcode administrator passwords. Provide credentials via environment variables only when running the provisioning script:
```bash
PROVISION_ADMIN_EMAIL="admin@yourdomain.com" \
PROVISION_ADMIN_NAME="Institution Super Admin" \
PROVISION_ADMIN_PASSWORD="StrongUniquePassword123!" \
npm run provision:super-admin
```

## 4. Verification Commands
- `npm run typecheck` — Strict TypeScript check
- `npm run lint` — ESLint check
- `npm run test:auth` — Automated RBAC, schema, environment separation, and security rules test suite
- `npm run build` — Production Next.js build
