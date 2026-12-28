# Institutional Settings — RENACER MUSIC ACADEMY

## Route
- `/admin/settings` (`src/app/(platform)/admin/settings/page.tsx`)

## API Endpoints
- `GET /api/admin/settings` (`settings:read`)
- `PUT /api/admin/settings` (`settings:write` — restricted to `super_admin` and `general_director`)

## Data Model (`institutionConfig/default`)
- `academyName`, `logoReference`, `contactEmail`, `contactPhone`, `address`, `defaultLanguage`, `supportedLanguages`, `timeZone`, `brandingNotes`, `updatedAt`, `updatedByUid`.
- Empty contact fields remain blank by default rather than inventing an address or phone number.
- Private credentials (Firebase service accounts, Backblaze B2 keys) are strictly excluded from institutional settings and managed via server environment variables.
