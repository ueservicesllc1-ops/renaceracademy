# Invoice Management & Printable Documents (Phase 09.1)

## Invoice Lifecycle
Statuses: `draft`, `issued`, `partially_paid`, `paid`, `overdue`, `void`, `refunded`.

## Consistency & Idempotency
- Unique invoice numbers (`{invoicePrefix}-{YYYY}-{ID}`).
- Recurring monthly invoices use deterministic document IDs (`inv_rec_{scheduleId}_{billingPeriod}`) verified inside Firestore transactions.
- Tax rate defaults to `0` basis points unless explicitly configured in `financialSettings`.
- Supports multiple partial payments against a single invoice with transactional balance recalculation (`calculateInvoiceBalance`).
- Printable HTML invoices (`/admin/finance/invoices/[id]`) and official payment receipts (`/admin/finance/payments/[id]`, restricted strictly to verified confirmed payments) are available via print styles; dedicated server-side PDF generation remains pending.
