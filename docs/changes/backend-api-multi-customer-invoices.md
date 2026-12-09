# API — Facturas para varios clientes con forma de pago por lote

## Contexto

El frontend permitirá crear una factura por cada cliente seleccionado, compartiendo las mismas líneas de producto y una única forma de pago para el lote (`CASH` o `CREDIT`). Si el lote es a crédito, solo se podrán seleccionar clientes con crédito habilitado.

Se requieren dos cambios en la API.

---

## Cambio 1 (obligatorio) — Filtro de clientes por forma de pago

### `GET /api/customers`

Nuevo query param opcional:

| Param         | Tipo   | Valores          | Obligatorio | Descripción                          |
| ------------- | ------ | ---------------- | ----------- | ------------------------------------ |
| `paymentType` | string | `CREDIT`, `CASH` | No          | Filtra por forma de pago del cliente |

### Regla de negocio

En el backend actual la forma de pago del cliente se deriva de `creditLimit`:

- `CREDIT` → `creditLimit > 0`
- `CASH` → `creditLimit <= 0`
- Sin param → sin filtro

### Ejemplo

```
GET /api/customers?paymentType=CREDIT&active=true&page=0&size=10&orderBy=legalName&orderDir=asc
```

### Respuesta

Sin cambios. `CustomerListResponse` ya incluye `paymentType` y `creditDays`.

### Validación

- Un valor distinto de `CREDIT`/`CASH` debe responder `400 Bad Request`.
- Aplicar también en `GET /api/customers/picker` por consistencia (opcional).

---

## Cambio 2 (recomendado) — Creación masiva atómica

Hoy el frontend hace N `POST /api/invoices`. Si una factura falla, las anteriores ya quedaron creadas. Para el flujo masivo se necesita una operación atómica.

### `POST /api/invoices/bulk`

**Permiso:** `SALES_INVOICES_INVOICES_CREATE`

### Request

```json
{
  "customerIds": ["uuid-c1", "uuid-c2", "uuid-c3"],
  "paymentType": "CREDIT",
  "issueDate": "2026-12-04",
  "notes": "Facturación mensual",
  "lines": [
    {
      "productId": "uuid-product",
      "quantity": 5,
      "unitPrice": 10.5,
      "warehouseAllocations": [{ "warehouseId": "uuid-wh", "allocated": 5 }]
    }
  ]
}
```

### Reglas

- `customerIds`: requerido, mínimo 2, máximo 100, sin duplicados.
- `paymentType`: requerido, `CASH` o `CREDIT`.
- Si `paymentType = CREDIT`: **todos** los clientes deben tener `creditLimit > 0`. Si alguno no cumple, no se crea ninguna factura.
- Si `paymentType = CASH`: se acepta cualquier cliente activo.
- `issueDate`: opcional; por defecto fecha actual.
- `lines`: mismas reglas que `POST /api/invoices` (al menos una línea, cantidades > 0, asignaciones completas).
- `dueDate`: **no lo envía el frontend**. El backend lo calcula por cliente:
  - `dueDate = issueDate + creditDays(customerId)`
- Stock: validar la demanda agregada por almacén:
  - `allocated × customerIds.length <= available`
  - Ejemplo: 3 clientes y 5 unidades ⇒ se requieren 15.
- Toda la operación debe ser transaccional: o se crean todas las facturas o ninguna.
- Cada factura debe tener su propio `invoiceNumber` y sus propias entidades de línea.

### Response `201 Created`

```json
{
  "invoices": [
    {
      "id": "uuid-1",
      "invoiceNumber": "FAC-000123",
      "customerId": "uuid-c1",
      "customerName": "Cliente 1",
      "paymentType": "CREDIT",
      "issueDate": "2026-12-04",
      "dueDate": "2027-01-03"
    },
    {
      "id": "uuid-2",
      "invoiceNumber": "FAC-000124",
      "customerId": "uuid-c2",
      "customerName": "Cliente 2",
      "paymentType": "CREDIT",
      "issueDate": "2026-12-04",
      "dueDate": "2027-01-18"
    }
  ]
}
```

### Error `422 Unprocessable Entity`

```json
{
  "code": "BULK_INVOICE_VALIDATION_FAILED",
  "message": "No se pudieron crear las facturas",
  "errors": [
    {
      "customerId": "uuid-c2",
      "code": "CUSTOMER_WITHOUT_CREDIT",
      "message": "El cliente no tiene crédito habilitado"
    },
    {
      "productId": "uuid-product",
      "warehouseId": "uuid-wh",
      "code": "INSUFFICIENT_STOCK",
      "message": "Stock insuficiente para 3 facturas: se requieren 15 y hay 12 disponibles"
    }
  ]
}
```

---

## Vencimiento por cliente

No se requiere campo nuevo. El backend ya calcula:

```text
dueDate = issueDate + creditDays del cliente
```

Cada factura del lote usa los días de crédito de **su** cliente.

Solo si el negocio pidiera editar manualmente el vencimiento, se agregaría:

```json
"customerDueDates": { "uuid-c1": "2027-01-03", "uuid-c2": "2027-01-18" }
```

Recomendación: no agregarlo; el cálculo debe quedar en el servidor.

---

## Criterios de aceptación backend

- [ ] `GET /api/customers?paymentType=CREDIT` devuelve solo clientes con `creditLimit > 0`.
- [ ] `GET /api/customers?paymentType=CASH` devuelve solo clientes con `creditLimit <= 0`.
- [ ] Sin `paymentType` el listado no cambia.
- [ ] `POST /api/invoices/bulk` crea una factura por cliente.
- [ ] Si el lote es crédito y un cliente no tiene crédito, responde `422` y no crea ninguna factura.
- [ ] Si el stock agregado no alcanza, responde `422` con detalle por producto/almacén.
- [ ] Cada factura devuelve su `dueDate` calculado con los días de crédito del cliente.
- [ ] La operación es atómica.
