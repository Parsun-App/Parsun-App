# Returns

Customer returns are child resources of an invoice and purchase returns are child resources of a purchase. Both are created, listed and removed from their parent detail page (`/sales/invoices/:id` and `/procurement/purchases/:id`); there are no standalone global screens.

## API

Invoice returns:

- `POST /api/invoices/{invoiceId}/returns` — `{ returnType, reason, lines }`
- `GET /api/invoices/{invoiceId}/returns` — paged list (`dateFrom`, `dateTo`, `customerId`, `search`, `returnType`, `page`, `size`, `orderBy`, `orderDir`)
- `GET /api/invoices/{invoiceId}/returns/{id}`
- `DELETE /api/invoices/{invoiceId}/returns/{id}`

Purchase returns:

- `POST /api/purchases/{purchaseId}/returns` — `{ returnType, reason, lines }`
- `GET /api/purchases/{purchaseId}/returns` — paged list (`dateFrom`, `dateTo`, `supplierId`, `search`, `returnType`, `page`, `size`, `orderBy`, `orderDir`)
- `GET /api/purchases/{purchaseId}/returns/{id}`
- `DELETE /api/purchases/{purchaseId}/returns/{id}`

`POST` bodies never include parent or customer/supplier identifiers; they are derived from the path. The invoice detail response includes `returns` and the purchase detail response includes `returns`.

## Architecture

Returns live inside `src/app/features/sales/invoices/` and purchase returns inside `src/app/features/procurement/purchases/` (dialogs, line tables, API/application services, models, permissions, i18n). Legacy `/sales/returns` and `/procurement/purchase-returns` links redirect to their parent lists.

## Rules

The UI validates the source document and returned quantities; the API enforces eligible quantities and applies stock changes atomically. Returns update the parent's `returnedQuantity`, `returnedTotal` and `returnStatus`.
