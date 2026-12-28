# Tuition & Pricing Management

## Configurable Pricing Model
- Stored in `tuitionPlans` with `USD` as default currency (no hardcoded institutional prices).
- Supports program-specific, academic-level-specific, and modality-specific (`in_person`, `online`, `hybrid`) pricing for enrollment fees, monthly tuition, and one-time charges.
- `billingAccounts.agreedPricingSnapshot` preserves the agreed pricing terms at enrollment; updating a tuition plan never retroactively modifies existing invoices.

## Routes & API
- `/admin/finance/tuition-plans`, `/admin/finance/tuition-plans/new`, `/admin/finance/tuition-plans/[id]`
- `/api/admin/finance/tuition-plans` (`GET`, `POST`)
