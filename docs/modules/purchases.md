# Purchases

Supplier purchase workflow with manufacturing, sending, receiving, confirmation, payments, cancellations and partial/full returns.

## Routes

- `/procurement/purchases` — list
- `/procurement/purchases/new` — create (form)
- `/procurement/purchases/:id` — detail
- `/procurement/purchases/:id/edit` — edit (only `DRAFT`)

Purchase returns are now child resources of a purchase and are managed from `/procurement/purchases/:id` (register return dialog and returns section). Legacy `/procurement/purchase-returns` links redirect to `/procurement/purchases`.

## Conventions

- All requests require `Authorization: Bearer <JWT>`.
- `LocalDate` is serialized as `"2026-12-10"`; `LocalDateTime` as `"2026-12-10T14:30:00"`.
- IDs are UUID strings.
- Paged responses: `{ content, totalElements, totalPages, size, number, first, last, empty }`.
- Common error body: `{ timestamp, status, code, error, message }`.

## Status flow

`DRAFT → MANUFACTURING → SENT → RECEIVING → CONFIRMED → PAID / PARTIALLY_PAID / OVERDUE`

| Status         | Meaning               | Enters stock |
| -------------- | --------------------- | ------------ |
| DRAFT          | Borrador              | No           |
| MANUFACTURING  | En fabricación        | No           |
| SENT           | Enviado por proveedor | No           |
| RECEIVING      | Recibiendo            | No           |
| CONFIRMED      | Confirmado / recibido | Yes          |
| PAID           | Pagado                | Yes          |
| PARTIALLY_PAID | Pago parcial          | Yes          |
| OVERDUE        | Vencido               | Yes          |
| CANCELLED      | Cancelado             | —            |
| PARTIAL_RETURN | Devolución parcial    | —            |
| FULLY_RETURNED | Devuelto total        | —            |

## Allowed actions by status

| Action    | Endpoint                                   | Permitted statuses                                               |
| --------- | ------------------------------------------ | ---------------------------------------------------------------- |
| Edit      | `PUT /api/purchases/{id}`                  | DRAFT                                                            |
| Delete    | `DELETE /api/purchases/{id}`               | DRAFT                                                            |
| Fabricate | `PUT /api/purchases/{id}/fabricate`        | DRAFT                                                            |
| Send      | `PUT /api/purchases/{id}/send`             | MANUFACTURING                                                    |
| Receive   | `PUT /api/purchases/{id}/receive`          | SENT                                                             |
| Confirm   | `PUT /api/purchases/{id}/confirm`          | RECEIVING                                                        |
| Cancel    | `PUT /api/purchases/{id}/cancel`           | DRAFT, MANUFACTURING, SENT, RECEIVING, CONFIRMED, PARTIALLY_PAID |
| Return    | `POST /api/purchases/{purchaseId}/returns` | SENT, RECEIVING, CONFIRMED, PAID, PARTIALLY_PAID, OVERDUE        |

On confirm: `paymentType = CASH` moves to `PAID`; `paymentType = CREDIT` moves to `CONFIRMED`.

## Purchase endpoints (`/api/purchases`)

### Create — `POST /api/purchases` — `PURCHASES_CREATE`

```json
{
  "supplierId": "uuid",
  "paymentType": "CREDIT",
  "issueDate": "2026-12-10",
  "dueDate": "2027-01-10",
  "notes": "Reposición de stock",
  "lines": [
    {
      "productId": "uuid",
      "quantity": 10,
      "unitCost": 12.5,
      "warehouseAllocations": [{ "warehouseId": "uuid", "quantity": 10 }]
    }
  ]
}
```

`paymentType` is `CREDIT` (default) or `CASH`. The sum of `warehouseAllocations[].quantity` must equal the line `quantity`. Returns `PurchaseDetailResponse` (201).

### List — `GET /api/purchases` — `PURCHASES_VIEW_LIST`

Query params: `fromDate`, `toDate`, `supplierId`, `status` (`ALL` for every status, omitted means only `DRAFT`), `productId`, `categoryId`, `search`, `page`, `size` (max 100), `orderBy` (`createdAt|purchaseNumber|supplierName|status|subtotal`), `orderDir` (`asc|desc`), `action` (`EDIT|CONFIRM|DELETE|CANCEL`).

Returns `PageResponse<PurchaseListResponse>` where each item is:

```json
{
  "id": "uuid",
  "purchaseNumber": "COM-2026-0001",
  "supplierId": "uuid",
  "supplierName": "Proveedor SA",
  "status": "MANUFACTURING",
  "paymentType": "CREDIT",
  "issueDate": "2026-12-10",
  "dueDate": "2027-01-10",
  "subtotal": 125.0,
  "lineCount": 2,
  "createdAt": "2026-12-10T14:30:00"
}
```

### Products for purchase — `GET /api/purchases/products` — `PURCHASES_VIEW_LIST`

Query params: `search`, `categoryId`, `page`, `size`. Returns `PageResponse<PurchaseProductResponse>`:

```json
{
  "id": "uuid",
  "code": "PROD-001",
  "name": "Producto A",
  "categoryId": "uuid",
  "categoryName": "Categoría",
  "active": true,
  "stock": 50,
  "stockItems": [
    {
      "warehouseId": "uuid",
      "warehouseCode": "ALM-01",
      "warehouseName": "Almacén principal",
      "quantity": 50,
      "reserved": 0,
      "available": 50
    }
  ],
  "purchasePrice": 12.5
}
```

### Detail — `GET /api/purchases/{id}` — `PURCHASES_VIEW_DETAIL`

```json
{
  "id": "uuid",
  "purchaseNumber": "COM-2026-0001",
  "supplierId": "uuid",
  "supplierName": "Proveedor SA",
  "supplierRif": "J-12345678-9",
  "createdBy": "uuid",
  "createdByName": "Usuario",
  "status": "CONFIRMED",
  "paymentType": "CREDIT",
  "issueDate": "2026-12-10",
  "dueDate": "2027-01-10",
  "notes": "Reposición",
  "subtotal": 125.0,
  "returnedTotal": 0,
  "totalPaid": 0,
  "balance": 125.0,
  "confirmedAt": "2026-12-10T15:00:00",
  "cancelledAt": null,
  "cancelledReason": null,
  "createdAt": "2026-12-10T14:30:00",
  "updatedAt": "2026-12-10T15:00:00",
  "lines": [
    {
      "id": "uuid",
      "productId": "uuid",
      "productName": "Producto A",
      "productCode": "PROD-001",
      "quantity": 10,
      "unitCost": 12.5,
      "subtotal": 125.0,
      "sellByLot": false,
      "lotType": null,
      "unitsPerLot": null,
      "baseQuantity": 10,
      "allocations": [
        {
          "warehouseId": "uuid",
          "warehouseCode": "ALM-01",
          "warehouseName": "Almacén principal",
          "allocatedQuantity": 10
        }
      ],
      "stockItems": [
        {
          "warehouseId": "uuid",
          "warehouseCode": "ALM-01",
          "warehouseName": "Almacén principal",
          "quantity": 50,
          "reserved": 0,
          "available": 50
        }
      ]
    }
  ]
}
```

### Update — `PUT /api/purchases/{id}` — `PURCHASES_EDIT` (only DRAFT)

```json
{
  "notes": "Notas nuevas",
  "paymentType": "CREDIT",
  "issueDate": "2026-12-10",
  "dueDate": "2027-01-10",
  "lines": [
    {
      "productId": "uuid",
      "quantity": 10,
      "unitCost": 12.5,
      "warehouseAllocations": [{ "warehouseId": "uuid", "quantity": 10 }]
    }
  ]
}
```

### Transitions

| Method | Route                           | Permission          | Body                                            |
| ------ | ------------------------------- | ------------------- | ----------------------------------------------- |
| PUT    | `/api/purchases/{id}/fabricate` | `PURCHASES_EDIT`    | —                                               |
| PUT    | `/api/purchases/{id}/send`      | `PURCHASES_EDIT`    | —                                               |
| PUT    | `/api/purchases/{id}/receive`   | `PURCHASES_EDIT`    | —                                               |
| PUT    | `/api/purchases/{id}/confirm`   | `PURCHASES_CONFIRM` | optional `{ "confirmationPassword": "******" }` |
| PUT    | `/api/purchases/{id}/cancel`    | `PURCHASES_CANCEL`  | `{ "reason": "..." }`                           |
| DELETE | `/api/purchases/{id}`           | `PURCHASES_DELETE`  | — (204)                                         |

Confirmation password is required only when the supplier credit is exceeded; a missing password returns `400`. Every transition returning a document returns `PurchaseDetailResponse`.

## Purchase returns (`/api/purchases/{purchaseId}/returns`)

### Create — `POST /api/purchases/{purchaseId}/returns` — `PURCHASES_CREATE`

```json
{
  "returnType": "MANUAL",
  "reason": "Productos defectuosos",
  "lines": [
    {
      "purchaseLineId": "uuid",
      "productId": "uuid",
      "quantity": 2,
      "unitCost": 12.5,
      "subtotal": 25.0,
      "allocations": [{ "warehouseId": "uuid", "allocated": 2 }]
    }
  ]
}
```

Rules enforced by the backend and reflected in the UI:

- `returnType` is `AUTOMATIC` or `MANUAL`.
- Only sent or received purchases: `SENT`, `RECEIVING`, `CONFIRMED`, `PAID`, `PARTIALLY_PAID`, `OVERDUE`.
- `quantity <= purchased - alreadyReturned`.
- Sum of `allocations[].allocated` equals `quantity`.
- `subtotal = quantity * unitCost`.
- Stock is deducted from the given warehouses.

Returns `PurchaseReturnResponse` (201):

```json
{
  "id": "uuid",
  "returnNumber": "PRET-2026-0001",
  "purchaseId": "uuid",
  "purchaseNumber": "COM-2026-0001",
  "supplierId": "uuid",
  "supplierName": "Proveedor SA",
  "supplierRif": "J-12345678-9",
  "returnType": "MANUAL",
  "reason": "Productos defectuosos",
  "total": 25.0,
  "createdBy": "uuid",
  "createdByName": "Usuario",
  "createdAt": "2026-12-10T16:00:00",
  "updatedAt": "2026-12-10T16:00:00",
  "lines": [
    {
      "purchaseLineId": "uuid",
      "productId": "uuid",
      "quantity": 2,
      "unitCost": 12.5,
      "subtotal": 25.0,
      "allocations": [
        {
          "warehouseId": "uuid",
          "warehouseName": "Almacén principal",
          "allocated": 2
        }
      ]
    }
  ]
}
```

### List — `GET /api/purchases/{purchaseId}/returns` — `PURCHASES_VIEW_LIST`

Query params: `dateFrom`, `dateTo`, `supplierId`, `purchaseId`, `search`, `returnType`, `page`, `size`, `orderBy` (`createdAt|returnNumber|returnType|total`), `orderDir`.

Each item:

```json
{
  "id": "uuid",
  "returnNumber": "PRET-2026-0001",
  "purchaseId": "uuid",
  "purchaseNumber": "COM-2026-0001",
  "supplierId": "uuid",
  "supplierName": "Proveedor SA",
  "returnType": "MANUAL",
  "reason": "Productos defectuosos",
  "total": 25.0,
  "lineCount": 1,
  "createdAt": "2026-12-10T16:00:00"
}
```

### Detail — `GET /api/purchases/{purchaseId}/returns/{id}` — `PURCHASES_VIEW_DETAIL`

Returns `PurchaseReturnResponse`.

### Delete — `DELETE /api/purchases/{purchaseId}/returns/{id}` — `PURCHASES_DELETE`

Returns 204. Restores stock and reverses totals.

## Inventory report (`/api/reports/purchases/inventory`)

| Method | Route    | Permission             |
| ------ | -------- | ---------------------- |
| GET    | `/pdf`   | `PURCHASES_REPORT_PDF` |
| GET    | `/excel` | `PURCHASES_REPORT_PDF` |

Optional query params: `warehouseId`, `categoryId` (both may be repeated to filter by several values), `search`. Returns a binary file (`application/pdf` or `.xlsx`) with `Content-Disposition: attachment; filename="reporte-inventario-compras-2026-12-10.pdf|xlsx"`.

Rows: Producto, Almacén, Categoría, Stock, Existencia mínima, Fabricando, Enviado, Recibiendo, Confirmado, Devuelto.

The frontend must request these endpoints with `responseType: 'blob'`.
