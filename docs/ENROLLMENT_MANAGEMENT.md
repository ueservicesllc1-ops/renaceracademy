# Enrollment Management — Renacer Music Academy

## Conversion & Financial Safeguards
- Implemented in `convertAcceptedApplicationToEnrollment` (`POST /api/admin/admissions/applications/[id]/convert`) and `/admin/enrollments/new`.
- **Transactional Duplicate Prevention**: Prevents duplicate student creation (matching existing student record by normalized email) and duplicate enrollment for the same student, program, and academic period.
- **Pricing Snapshots**: Copies `agreedPricingSnapshot` from the selected tuition plan into `billingAccounts` at conversion time so future tuition plan updates never alter existing financial agreements.
- **Student vs. Responsible Payer Separation**: Preserves `responsiblePayerUid` and `responsiblePayerType` (`student`, `parent_guardian`, `sponsor`) separately from the enrolled student.
- **Activation Guard**: Conversion only permits `pending` or `awaiting_payment` initial statuses — never auto-activates enrollment before mandatory onboarding requirements are met, and never auto-charges tuition.
- **Phase 09 Financial Control**: Payment confirmation, Zelle verification, Stripe/PayPal webhooks, and invoice balances remain strictly governed by Phase 09 / 09.1 financial logic.
- **Idempotent Notifications**: Enrollment initiation dispatches an idempotent notification (`enr_init_{enrollmentId}`).
