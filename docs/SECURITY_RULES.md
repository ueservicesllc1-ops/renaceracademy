# Firestore Security Rules — RENACER MUSIC ACADEMY

Defined in `firestore.rules` (`rules_version = '2';`) and deployed alongside `firestore.indexes.json`.

## Core Security Principles
1. **Deny by default**: Catch-all rule `match /{document=**} { allow read, write: if false; }`.
2. **Zero permissive rules**: No `allow read, write: if request.auth != null;` anywhere.
3. **Authoritative custom claims**: Role checks read `request.auth.token.role` and `request.auth.token.accountStatus` synchronized exclusively by Firebase Admin SDK.
4. **Anti-escalation**: `validSelfUserUpdate()` strictly limits self-updates on `users/{uid}` to `fullName`, `phone`, `photoURL`, `preferredLanguage`, and `updatedAt`, explicitly asserting `role`, `accountStatus`, `uid`, and `email` remain unchanged.
5. **Relationship & ownership enforcement**:
   - Students can read only their own `students`, `enrollments`, `payments`, `invoices`, and `subscriptions` records.
   - Parents can read only students listed in `parents/{uid}.linkedStudentIds` via `isParentLinkedToStudent(studentId)`.
   - Teachers can read only students listed in `teachers/{uid}.assignedStudentIds` via `isTeacherAssignedToStudent(studentId)`.
6. **Financial & Audit Integrity**:
   - `payments`, `invoices`, and `subscriptions` writes are restricted to `super_admin` and `general_director`.
   - `auditLogs` forbids all client `create`, `update`, and `delete` operations (`allow create, update, delete: if false;`); writes happen solely via trusted Admin SDK server code.
