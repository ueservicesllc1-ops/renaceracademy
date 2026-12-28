# Admissions Interviews & Musical Auditions

## Appointment & Evaluation Workflow
- Stored in `admissionInterviews` and managed via `POST /api/admin/admissions/applications/[id]` (`admissions:interviews:manage`).
- Supports `interview` and `audition` appointments with UTC scheduling, institutional time zone, modality (`in_person`, `online`, `hybrid`), assigned evaluator, and descriptive program-configurable criteria notes.
- Applicants are **never** automatically rejected based on an arbitrary numerical score; authorized academic leadership records the final admission decision.
