# Parent & Guardian Management

## Verified Relationships
- Stored in `guardianRelationships` and managed via `/api/admin/guardians` (`guardians:manage`).
- Supports multiple guardians per student, relationship type, primary guardian flag, emergency contact flag, and explicit `isResponsiblePayer` flag.
- **Security Rule**: A parent cannot gain access to a student record merely by submitting a matching email address; guardian relationships must be explicitly verified (`verificationStatus: "verified"`) by authorized staff with audit logging (`guardian.verified`).
