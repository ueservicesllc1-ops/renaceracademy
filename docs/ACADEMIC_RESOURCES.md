# Academic Resources & Backblaze B2 Storage — RENACER MUSIC ACADEMY

## Routes & Endpoints
- `/admin/academic-resources`
- `GET`, `POST /api/admin/academic-resources` (`academic_resources:read`, `academic_resources:write`)
- `GET /api/academic-resources/[id]/access` — Server-side authorized access & temporary signed URL generator

## Secure Storage Architecture (`src/lib/storage/b2-storage.ts`)
- **Provider**: Backblaze B2 S3-compatible storage (`B2_BUCKET_NAME`, `B2_REGION`, `B2_ENDPOINT`, `B2_KEY_ID`, `B2_APPLICATION_KEY`) configured strictly server-side in `.env.local`.
- **No Public URLs for Private Assets**: Private academic resources are accessed only through `/api/academic-resources/[id]/access`, which checks `canUserAccessResource(...)` against the verified session user's role, student enrollments, or teacher program assignments, and returns a short-lived AWS Signature V4 presigned GET URL.
- **Visibility Tiers**: `public`, `authenticated_students`, `enrolled_students`, `assigned_teachers`, `administrators`.
- **Current Limitation**: Metadata cataloging and signed download URL generation are implemented; direct binary upload streaming from browser to B2 is planned for the dedicated media upload phase.
