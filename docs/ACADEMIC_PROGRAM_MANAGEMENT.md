# Academic Program & Level Management — RENACER MUSIC ACADEMY

## Routes
- `/admin/programs` — Official program catalog management
- `/admin/programs/[id]` — Program configuration and deactivation
- `/admin/academic-levels` — Five official progression levels with live student counts

## API Endpoints
- `GET` / `POST /api/admin/programs` (`programs:read` / `programs:write`)
- `GET` / `PATCH /api/admin/programs/[id]` (`programs:read` / `programs:write`)
- `GET` / `PATCH /api/admin/academic-levels` (`academic_levels:read` / `academic_levels:write`)

## Institutional Rules
- **Six Official Departments Only**: `piano`, `guitar`, `bass`, `drums`, `singing`, `music_production`. Music Theory is integrated transversely; Music Direction and Worship Leadership are not offered in the initial phase.
- **Duplicate Code & Slug Prevention**: `createProgramAuthorized` and `updateProgramAuthorized` reject duplicate `code` (`DUPLICATE_PROGRAM_CODE`) and `slug` (`DUPLICATE_PROGRAM_SLUG`).
- **Historical Integrity**: Deactivating a program preserves existing enrollments; academic levels cannot be deleted.
