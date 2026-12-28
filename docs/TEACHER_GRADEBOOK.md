# Teacher Gradebook & Evaluation Workspace

## Scope & Authorization
- Teachers can only access gradebooks and evaluation workspaces for classes explicitly assigned to them (`classGroup.teacherId === user.uid`).
- Evaluating a student verifies both teacher class ownership and active student assignment (`classAssignments` with `status === "active"`).
- Publishing grades requires `grades:publish`; saving drafts or returning submissions requires `assessments:evaluate`.

## Workflows
- **Evaluation Workspace** (`/teacher/assessments/[id]`): inspect submissions and revision counts, score rubric criteria or enter numeric scores, record `publicFeedback` and `privateTeacherNotes`, and choose **Save Draft**, **Publish Grade**, or **Return for Revision**.
- **Class Gradebook** (`/teacher/gradebook`, `/api/teacher/gradebook`): displays enrolled roster, per-assessment draft/published status, and `gradebookRecords` weighted summaries (marked `Incomplete` until all weighted assessments are published unless institutional policy allows partial calculation).
