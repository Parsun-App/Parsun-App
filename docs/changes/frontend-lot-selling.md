# Frontend — Venta y compra por lote

## Objetivo

Permitir que un producto medido en `UNIT` se venda o compre por unidad o por lote (caja, bolsa, bulto, etc.), y que el backend refleje el stock en unidades base.

El backend ya está implementado. El frontend solo debe enviar `sellByLot` y mostrar la equivalencia.

---

## 1. Configuración en el producto

`POST /api/products` y `PUT /api/products/{id}` aceptan:

```json
{
  "baseUnit": "UNIT",
  "sellByLot": true,
  "lotType": "BOX",
  "unitsPerLot": 5
}
```

Reglas:

- Solo `baseUnit = "UNIT"` puede tener `sellByLot = true`.
- `lotType` es obligatorio cuando `sellByLot = true`.
- `unitsPerLot` debe ser mayor que cero.
- Si `sellByLot = false`, no se muestran los campos de lote.

Tipos de lote:

```text
BOX       Caja
BAG       Bolsa
PACK      Bulto
SACK      Saco
CASE      Caja máster
ROLL      Rollo
PALLET    Pallet
CONTAINER Contenedor
DOZEN     Docena
PAIR      Par
OTHER     Otro
```

Las respuestas de producto incluyen:

```json
{
  "baseUnit": "UNIT",
  "sellByLot": true,
  "lotType": "BOX",
  "unitsPerLot": 5
}
```

---

## 2. Selector de producto

`GET /api/products?customerId=...` devuelve `ProductWithStockResponse` con:

```json
{
  "id": "uuid",
  "code": "PRD-0004",
  "name": "Steel screw 1/4",
  "baseUnit": "UNIT",
  "sellByLot": true,
  "lotType": "BOX",
  "unitsPerLot": 5,
  "customerPrice": 0.12,
  "totalStock": 500,
  "stock": []
}
```

El frontend debe usar `sellByLot`, `lotType` y `unitsPerLot` para mostrar la opción de lote.

---

## 3. Contrato de líneas

Cuando el usuario elige vender o comprar por lote:

- `quantity` va en **lotes**.
- Las asignaciones por almacén van en **lotes**.
- El backend multiplica por `unitsPerLot` y mueve el stock en unidades base.

### Factura individual

```http
POST /api/invoices
```

```json
{
  "customerId": "uuid",
  "paymentType": "CASH",
  "issueDate": "2026-12-04",
  "notes": "Venta por caja",
  "lines": [
    {
      "productId": "uuid",
      "sellByLot": true,
      "quantity": 2,
      "unitPrice": 50,
      "warehouseAllocations": [
        { "warehouseId": "uuid", "allocated": 2 }
      ]
    }
  ]
}
```

### Factura masiva

```http
POST /api/invoices/bulk
```

Misma línea dentro de `lines`.

### Orden

```http
POST /api/orders
```

```json
{
  "customerId": "uuid",
  "notes": "Orden por caja",
  "quoteIds": [],
  "lines": [
    {
      "productId": "uuid",
      "sellByLot": true,
      "quantity": 2,
      "unitPrice": 50,
      "warehouseAllocations": [
        { "warehouseId": "uuid", "allocated": 2 }
      ]
    }
  ]
}
```

### Cotización

```http
POST /api/quotes
```

```json
{
  "customerId": "uuid",
  "expiryDate": "2026-12-31",
  "notes": "Cotización por caja",
  "lines": [
    {
      "productId": "uuid",
      "sellByLot": true,
      "quantity": 2,
      "unitPrice": 50,
      "warehouseAllocations": [
        { "warehouseId": "uuid", "allocatedQuantity": 2 }
      ]
    }
  ]
}
```

> En cotizaciones la asignación se llama `allocatedQuantity`, no `allocated`.

### Compra

```http
POST /api/purchases
```

```json
{
  "supplierId": "uuid",
  "paymentType": "CREDIT",
  "lines": [
    {
      "productId": "uuid",
      "sellByLot": true,
      "quantity": 2,
      "unitCost": 40,
      "warehouseAllocations": [
        { "warehouseId": "uuid", "quantity": 2 }
      ]
    }
  ]
}
```

> En compras la asignación se llama `quantity`.

---

## 4. Respuesta de líneas

Todas las líneas devuelven:

```json
{
  "quantity": 2,
  "sellByLot": true,
  "lotType": "BOX",
  "unitsPerLot": 5,
  "baseQuantity": 10
}
```

- `quantity`: cantidad en lotes si `sellByLot = true`; si no, unidades base.
- `baseQuantity`: cantidad real que se movió en stock.
- `lotType` y `unitsPerLot`: snapshot del lote al momento del documento.

La UI puede mostrar:

```text
2 cajas (10 unidades)
```

---

## 5. Lógica de UI

### Línea de documento

Si el producto tiene `sellByLot = true`:

```text
Modo: [ Unidad ] [ Caja ]
Cantidad: 2
Equivalencia: 10 unidades
```

- Si el modo es `Unidad`:
  - `sellByLot = false`
  - `quantity` = unidades
  - `allocated` = unidades
- Si el modo es `Lote`:
  - `sellByLot = true`
  - `quantity` = lotes
  - `allocated` = lotes
  - Mostrar `baseQuantity = quantity × unitsPerLot`.

El stock disponible debe mostrarse en unidades base y, si aplica, en lotes:

```text
Disponible: 10 cajas (50 unidades)
```

### Inputs

- Producto `UNIT` sin lote: `step = 1`.
- Producto `UNIT` con lote:
  - Modo unidad: `step = 1`.
  - Modo lote: `step = 1`.
- Producto de medida (`KG`, `L`, `M`, `CM`, `M2`): `step = 0.001`.

---

## 6. Tipos TypeScript sugeridos

```ts
export type LotType =
  | 'BOX'
  | 'BAG'
  | 'PACK'
  | 'SACK'
  | 'CASE'
  | 'ROLL'
  | 'PALLET'
  | 'CONTAINER'
  | 'DOZEN'
  | 'PAIR'
  | 'OTHER';

export interface ProductLotConfig {
  sellByLot: boolean;
  lotType: LotType | null;
  unitsPerLot: number | null;
}

export interface LineLotFields {
  sellByLot?: boolean;
}

export interface LineLotResponse {
  quantity: number;
  sellByLot: boolean;
  lotType: LotType | null;
  unitsPerLot: number | null;
  baseQuantity: number;
}
```

---

## 7. Errores

- `sellByLot: true` en un producto que no lo permite → `400`.
- `saleByLot` no existe; el campo correcto es `sellByLot`.

Mensaje esperado del backend:

```text
Product cannot be sold by lot: <productId>
```

o, en compras:

```text
Product cannot be purchased by lot: <productId>
```

---

## 8. Criterios de aceptación

- [ ] El formulario de producto permite configurar lote solo si `baseUnit = UNIT`.
- [ ] Se puede elegir tipo de lote y unidades por lote.
- [ ] El selector de producto muestra si el producto se vende por lote.
- [ ] En factura, orden, cotización y compra se puede elegir unidad o lote.
- [ ] Al elegir lote, `quantity` y asignaciones se envían en lotes.
- [ ] La UI muestra la equivalencia en unidades base.
- [ ] El stock mostrado y descontado coincide con `baseQuantity`.
- [ ] La conversión de cotización a orden mantiene el lote.
- [ ] Los productos de medida (`CM`, `KG`, `L`, `M2`) no muestran opción de lote.
