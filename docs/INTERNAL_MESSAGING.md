# Internal Institutional Messaging (Completed — Phase 10.1)

## Interactive Messaging Inbox Routes
- Admin: `/admin/communications/messages`
- Teacher: `/teacher/messages`
- Student: `/student/messages`
- Parent: `/parent/messages`

All four portals share `MessagingInboxClient` backed by `/api/conversations` and `/api/conversations/[id]/messages` (`GET` paginated, `POST` send, `PATCH` mark messages read).

## Controlled Access Policies
Enforced server-side via `canInitiateConversation`:
- No anonymous messaging and no public chat rooms.
- **Students**: may message only assigned teachers or administration.
- **Parents**: may message only teachers of linked children or administration.
- **Teachers**: may message only assigned students, their linked parents, or administration.
- **Administrators**: permission-restricted institutional communication audited via `conversation.created`.
