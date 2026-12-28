# Classroom Management — RENACER MUSIC ACADEMY

## Routes & Endpoints
- `/admin/classrooms`
- `GET`, `POST`, `PATCH /api/admin/classrooms` (`classrooms:read`, `classrooms:write`)

## Capabilities
- Catalogs physical music studios and virtual teaching locations (`isVirtual: boolean`) with `maxCapacity`, `equipment[]`, `accessibilityNotes`, and `status` (`active | inactive`).
- Scheduling checks prevent assigning a class group whose `maxCapacity` exceeds the physical classroom's `maxCapacity` (`CLASSROOM_CAPACITY_EXCEEDED`).
