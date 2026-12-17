# Debit Notes

Customer debit notes are child resources of an invoice. They are created, listed and removed from the invoice detail page (`/sales/invoices/:id`) through the note dialog; there is no standalone global screen.

## API

All endpoints are scoped to the parent invoice and inherit its customer:

- `POST /api/invoices/{invoiceId}/debit-notes` — `{ amount, reason }`
- `GET /api/invoices/{invoiceId}/debit-notes` — paged list (`dateFrom`, `dateTo`, `customerId`, `search`, `page`, `size`, `orderBy`, `orderDir`)
- `GET /api/invoices/{invoiceId}/debit-notes/{id}`
- `DELETE /api/invoices/{invoiceId}/debit-notes/{id}`

The invoice detail endpoint also returns `notesList` entries with `type: "DEBIT"`.

## Architecture

Feature code lives inside `src/app/features/sales/invoices/` (`services/api`, `services/application`, `services/mappers`, `models`, `permissions`, `i18n`). The shared note dialog is `src/app/shared/ui/note-form-dialog/`.

## Rules

The UI validates positive amounts and a non-empty reason; balance rules are enforced by the API. Legacy `/sales/debit-notes` links redirect to `/sales/invoices`.
