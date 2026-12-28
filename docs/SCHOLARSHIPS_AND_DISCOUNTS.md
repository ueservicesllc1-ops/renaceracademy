# Scholarships & Discounts

## Structure
- `discounts`: percentage or fixed-amount discounts (`enrollment`, `monthly_tuition`, `promotional`, `family`, `administrative`).
- `scholarships`: institutional scholarship programs with approval authority and eligibility rules.
- `studentDiscountAssignments`: explicit student assignments linking a student to an approved discount or scholarship.

## Invoice Application
When an invoice is created, active assigned discounts are applied via `calculateDiscountAmountCents` (clamped so discounts never produce a negative total) and `appliedDiscountIds` + `discountTotalCents` are preserved permanently on the invoice snapshot.
