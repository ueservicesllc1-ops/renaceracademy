# System Architecture — RENACER MUSIC ACADEMY

This document consolidates the technical decisions established across Phases 01, 02, and 03.

## 1. Technology Stack
- **Framework**: Next.js 15 (App Router) with React 19
- **Language**: TypeScript (`strict: true`)
- **Styling**: Tailwind CSS v4 (`@tailwindcss/postcss`) + CSS custom property design tokens
- **Validation**: Zod (`src/lib/db/models.ts`, `src/lib/env.ts`)
- **Authentication & Database**: Firebase Authentication (Web SDK + Admin SDK) and Cloud Firestore
- **Iconography**: `lucide-react`

## 2. Application Route Groups
- `src/app/(public)/` — Public institutional website (16 bilingual routes, Spanish default + English, SEO metadata, JSON-LD, sitemap, robots).
- `src/app/(platform)/` — Protected private portals (`/admin/*`, `/teacher/*`, `/student/*`, `/parent/*`) guarded server-side via HTTP-only Firebase session cookies and RBAC.
- `src/app/api/` — Server-side API route handlers (`/api/auth/register-profile`, `/api/auth/session`, `/api/auth/me`, `/api/admin/users/role`, `/api/admin/users/status`).

## 3. Layered Backend Architecture
- `src/lib/env.ts` — Centralized environment validation & dev/production emulator guard.
- `src/lib/firebase/` — Strict separation of browser-safe Web SDK (`client.ts`) and server-only Admin SDK (`admin.ts`).
- `src/lib/auth/` — Roles, permission matrix, HTTP-only session cookies, server-side authorization guards, and client auth actions.
- `src/lib/db/` — Typed Firestore document models, Zod schemas, and repository services.
