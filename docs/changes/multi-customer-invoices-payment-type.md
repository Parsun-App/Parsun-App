# Facturas para varios clientes con forma de pago por lote

## 1. Objetivo

Al crear facturas para varios clientes a la vez:

1. Elegir **primero** la forma de pago del lote: `CREDIT` (crédito) o `CASH` (contado).
2. Si el lote es a **crédito**, el selector de clientes solo debe mostrar clientes cuya forma de pago sea crédito.
3. Si el lote es de **contado**, el selector debe mostrar todos los clientes.
4. Cada factura generada debe conservar el **vencimiento propio del cliente** (fecha de emisión + días de crédito del cliente).
5. La forma de pago del lote aplica a **todas** las facturas creadas; no se toma la forma de pago individual de cada cliente.
6. El **stock se calcula multiplicado por la cantidad de clientes**: si cada factura lleva 5 unidades y son 3 clientes, se requieren **15**, no 5. El frontend debe mostrar y advertir esto al usuario, no solo la API.

---

## 2. Estado actual

### Frontend (`cashly-app`)

- `invoice-form-page.component.ts` ya tiene un modo `bulkMode` y crea una factura por cada cliente seleccionado con `forkJoin` de `POST /api/invoices`.
- Hoy el flujo abre el selector de clientes inmediatamente al activar el modo masivo, sin pedir forma de pago.
- Hoy la forma de pago se toma del **primer cliente** y en el submit se resuelve **por cliente** (`resolvePaymentType(customer.paymentType)`), no por lote.
- Ya existen señales para vencimiento por cliente (`dueDatesByCustomer`, `creditDaysByCustomer`) y se muestran en la lista de clientes seleccionados.
- El selector de clientes usa el lookup compartido de clientes (`CUSTOMER_LOOKUP`) contra `GET /api/customers`.
- El filtro de clientes **no** soporta `paymentType` ni en el frontend ni en la API.

### Backend (`cashly-api`)

- `CustomerListResponse` ya devuelve `paymentType` y `creditDays`; no hace falta agregarlos.
- La forma de pago del cliente se **deriva** de `creditLimit > 0` (`Customer.getPaymentType()`): crédito si tiene límite de crédito, contado si no.
- `GET /api/customers` **no** tiene filtro por `paymentType`.
- `POST /api/invoices` ya calcula `dueDate = issueDate + customerCreditTerms.creditDays(customerId)`.
- No existe endpoint masivo de facturas.

---

## 3. Cambios requeridos en la API

### 3.1 Requerido — Filtro de clientes por forma de pago

**Endpoint:** `GET /api/customers`

**Nuevo query param:**

| Param         | Tipo   | Valores          | Obligatorio | Descripción                          |
| ------------- | ------ | ---------------- | ----------- | ------------------------------------ |
| `paymentType` | string | `CREDIT`, `CASH` | No          | Filtra por forma de pago del cliente |

**Regla de negocio (backend actual):**

- `CREDIT` → `customer.creditLimit > 0`.
- `CASH` → `customer.creditLimit <= 0`.
- Si el param no viene, no se filtra.

**Respuesta:** sin cambios (`PageResponse<CustomerListResponse>`), ya incluye `paymentType` y `creditDays`.

**Ejemplo:**

```
GET /api/customers?paymentType=CREDIT&active=true&page=0&size=10&orderBy=legalName&orderDir=asc
```

**Archivos backend a tocar:**

- `partners/customers/profile/infrastructure/web/CustomerController.java`
  - Agregar `@RequestParam(required = false) String paymentType` en `getAll` y en `getForPicker` (opcional en picker, recomendado por consistencia).
- `partners/customers/profile/application/list/use_case/ListCustomersUseCase.java`
  - Agregar el param y propagarlo al repositorio.
- `partners/customers/profile/domain/repository/CustomerRepository.java`
  - Extender la firma de `findAllWithFilters`.
- `partners/customers/profile/infrastructure/persistence/adapters/JpaCustomerRepository.java`
  - Propagar el param.
- `partners/customers/profile/infrastructure/persistence/repositories/SpringDataCustomerRepository.java`
  - Agregar condición al JPQL:
    ```sql
    AND (:paymentType IS NULL
         OR (:paymentType = 'CREDIT' AND c.creditLimit > 0)
         OR (:paymentType = 'CASH'   AND c.creditLimit <= 0))
    ```
- Tests de controller, use case y repositorio.

> `paymentType` debe validarse contra el enum; un valor desconocido debe responder `400`.

### 3.2 Recomendado — Endpoint masivo de facturas (atómico)

Hoy el frontend hace N `POST /api/invoices`. Si una factura falla (por ejemplo, un cliente sin crédito o un producto sin stock), las anteriores ya quedaron creadas: no es atómico. Para el flujo masivo se recomienda un endpoint único.

**Endpoint:** `POST /api/invoices/bulk`

**Permiso:** `SALES_INVOICES_INVOICES_CREATE`

**Request:**

```json
{
  "customerIds": ["uuid-c1", "uuid-c2"],
  "paymentType": "CREDIT",
  "issueDate": "2026-12-04",
  "notes": "Facturación mensual",
  "lines": [
    {
      "productId": "uuid-product",
      "quantity": 2,
      "unitPrice": 10.5,
      "warehouseAllocations": [{ "warehouseId": "uuid-wh", "allocated": 2 }]
    }
  ]
}
```

**Validaciones:**

- `customerIds`: requerido, mínimo 2, máximo 100, sin duplicados.
- `paymentType`: requerido, `CASH` o `CREDIT`.
- Si `paymentType = CREDIT`: **todos** los clientes deben tener `creditLimit > 0`. Si alguno no, responder `422` con el detalle por cliente.
- Si `paymentType = CASH`: se acepta cualquier cliente activo.
- `issueDate`: opcional; por defecto fecha actual.
- `lines`: igual que `POST /api/invoices` (al menos una, cantidades > 0, asignaciones completas).
- `dueDate`: **no se envía desde el frontend**. El backend lo calcula por cliente:
  - `dueDate = issueDate + creditDays(customerId)`.
- Stock: validar la demanda agregada `allocated × cantidadDeClientes` por almacén, para fallar temprano. Si se mantiene la semántica actual de borradores, el stock se afecta al confirmar; aun así la validación agregada evita lotes imposibles.
- La operación debe ser **transaccional**: o se crean todas las facturas o ninguna.
- Cada factura recibe su propio `invoiceNumber` y sus propias entidades de línea.

**Response `201 Created`:**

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

**Error `422 Unprocessable Entity`:**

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
      "message": "Stock insuficiente para 2 facturas"
    }
  ]
}
```

**Archivos backend sugeridos:**

- `sales/invoices/invoices/application/create/bulk/request/CreateBulkInvoiceRequest.java`
- `sales/invoices/invoices/application/create/bulk/response/BulkInvoiceResponse.java`
- `sales/invoices/invoices/application/create/bulk/use_case/CreateBulkInvoicesUseCase.java`
- `sales/invoices/invoices/infrastructure/web/InvoiceController.java`
  - Agregar `@PostMapping("/bulk")`.
- `sales/invoices/invoices/infrastructure/config/**`
  - Registrar el nuevo use case como bean.
- Reutilizar la lógica de `CreateInvoiceUseCase` (validación de líneas, numeración, mapeo) sin duplicarla.
- Tests de use case + controller.

### 3.3 Vencimiento por cliente — sin cambio obligatorio

El backend ya calcula el vencimiento por cliente con sus días de crédito. No se requiere un campo nuevo `dueDate` en el request.

Solo si el negocio necesita permitir **editar manualmente** el vencimiento por cliente, se agregaría un mapa opcional:

```json
"customerDueDates": { "uuid-c1": "2027-01-03", "uuid-c2": "2027-01-18" }
```

Recomendación: **no** agregarlo ahora; mantener el cálculo en el servidor evita manipulación desde el cliente.

---

## 4. Plan frontend (`cashly-app`)

### Fase 1 — Selección de forma de pago + filtro (obligatoria)

1. **Nuevo componente de diálogo** `components/bulk-payment-type-dialog/`
   - Se abre al pulsar "Crear factura para varios clientes".
   - Opciones: `Crédito` y `Contado`.
   - Al confirmar, devuelve `PaymentType`; al cancelar no entra en modo masivo.
   - Textos en español.

2. **Estado del lote** en `invoice-form-page.component.ts`
   - `batchPaymentType = signal<PaymentType | null>(null)`.
   - `toggleBulkMode()` deja de abrir el selector directo: abre el diálogo y, al elegir, activa `bulkMode`, fija `form.controls.paymentType` al valor del lote y abre el selector de clientes.
   - Bloquear el cambio de forma de pago una vez elegido el lote (mostrar solo lectura) o, si se cambia, reiniciar la selección de clientes.
   - En modo edición el flujo masivo sigue deshabilitado.

3. **Filtro del selector de clientes**
   - `openCustomerSelection(true)` debe pasar `filters: { paymentType: 'CREDIT' }` cuando el lote es a crédito.
   - Cuando el lote es de contado, **no** se pasa filtro (se muestran todos).
   - El filtro debe ser **server-side**; no filtrar solo la página actual.

4. **API cliente**
   - `CustomerFilters`: agregar `paymentType?: 'CASH' | 'CREDIT'`.
   - `CustomerApiService.getAll`: enviar `params.set('paymentType', filters.paymentType)`.
   - `CUSTOMER_LOOKUP.load`: leer `query.filters['paymentType']` y pasarlo a `getAll`.
   - No hace falta exponer un filtro visible adicional; se inyecta como valor inicial desde el modal de selección.

5. **Al confirmar clientes**
   - Validar que, si el lote es `CREDIT`, todos los clientes tengan `paymentType === 'CREDIT'`.
   - Guardar `creditDaysByCustomer` y calcular `dueDatesByCustomer` con la fecha de emisión.
   - Mostrar el vencimiento por cliente en la lista de seleccionados (ya existe la UI; reutilizarla).
   - Para `CASH`, no mostrar vencimientos.

6. **Submit (mientras no exista el endpoint masivo)**
   - Mantener el `forkJoin` actual como fallback, pero:
     - Enviar `paymentType` del lote para todas las facturas.
     - Eliminar `resolvePaymentType(customer.paymentType)` por cliente.
     - Mantener el `dueDate` calculado solo en el backend.
   - Advertir en UI que el vencimiento de cada factura se calcula con los días de crédito del cliente.

7. **i18n (`es.json` / `en.json`)**
   - `finance.billing.invoices.bulkPaymentTypeTitle`
   - `finance.billing.invoices.bulkPaymentTypeHint`
   - `finance.billing.invoices.bulkCreditOnlyCustomers`
   - `finance.billing.invoices.bulkCashAllCustomers`
   - Ajustar textos existentes de "varios clientes".

8. **Tests**
   - Diálogo: selección de crédito/contado, cancelación.
   - Form: no abre selector sin forma de pago; pasa filtro `CREDIT`; no pasa filtro en contado.
   - Submit: todas las facturas usan la forma de pago del lote.
   - Vencimientos por cliente calculados y visibles.
   - Lookup/API: se envía `paymentType` cuando corresponde.

### Stock en el frontend (obligatorio, no opcional)

El multiplicador de stock es `selectedCustomers().length`. Ejemplo: 3 clientes y 5 unidades por factura ⇒ requerido total 15.

1. **Tabla de líneas (`order-items-table`)**
   - Mostrar siempre, cuando `stockMultiplier() > 1`:
     - `Por factura: 5 × 3 clientes`
     - `Requerido total: 15`
     - `Disponible: X`
   - Marcar la línea en rojo si `requerido total > disponible`.
   - No mostrar solo "disp: X": el número que manda es el requerido total.
   - Corregir la comparación actual (`isItemOverAllocated`) para usar siempre `quantity × stockMultiplier` contra el disponible real de los almacenes seleccionados.

2. **Asignación por almacén (`stock-allocation-button` / `warehouse-stock-dialog`)**
   - Pasar `stockMultiplier` al botón y al diálogo.
   - Cada entrada de almacén debe validar `allocated × N <= available`.
   - El máximo permitido por almacén debe ser `available / N` (no `available` completo), para que no se pueda asignar 5 por factura cuando solo alcanza para 3.
   - Mostrar por almacén: `Disponible X · Requerido para N facturas: allocated × N`.
   - El total del diálogo debe mostrar el total por factura y el total requerido para el lote.

3. **Aviso global en el formulario**
   - `computed` `bulkStockIssues()` que devuelva, por producto, `{ requerido, disponible, almacen }` cuando no alcance.
   - Banner visible (no solo toast al enviar) cuando haya faltantes:
     > "Stock insuficiente para 3 facturas: Producto X requiere 15 y hay 12 disponibles."
   - Deshabilitar el botón de crear mientras existan faltantes.
   - Mantener el toast actual como respaldo al intentar enviar.

4. **Selector de productos**
   - Mostrar en el picker el stock disponible y aclarar que el requerimiento es `cantidad seleccionada × N`.
   - Si un producto no alcanza para N facturas con cantidad 1, marcarlo visiblemente (sin bloquear la selección, porque la cantidad puede ajustarse después).

5. **Unificar la lógica**
   - Extraer un helper compartido (por ejemplo `shared/utils/bulk-stock.ts`) usado por la tabla, el diálogo de almacenes y el formulario, para que las tres vistas calculen igual.
   - Evitar la duplicación actual entre `hasInsufficientBulkStock()` (formulario) e `isItemOverAllocated()` (tabla).

6. **Tests**
   - 3 clientes × 5 unidades ⇒ requerido 15.
   - 3 clientes, disponible 12 ⇒ línea roja, banner, submit deshabilitado.
   - Asignación por almacén limitada a `available / N`.
   - Cambiar la cantidad o el número de clientes recalcula el requerimiento.
   - Sin faltantes ⇒ no se muestra banner y el submit se habilita.

> Importante: el stock no se afecta al crear los borradores, pero el frontend debe impedir lotes que luego no se podrán confirmar. El backend también valida la demanda agregada (`allocated × N`) al crear el lote.

### Fase 2 — Endpoint masivo (recomendada)

1. **Modelos**
   - `models/interfaces/invoice-bulk-create.interface.ts`
   - `models/interfaces/invoice-bulk-response.interface.ts`

2. **API**
   - `InvoiceApiService.createBulk(data): Observable<InvoiceBulkResponse>`
     → `POST /api/invoices/bulk`.

3. **Aplicación**
   - `InvoiceApplicationService.createBulk(data)`.
   - Actualizar la lista local con las facturas devueltas.

4. **Formulario**
   - `submit()` en modo masivo llama `createBulk` y navega al detalle de la primera factura.
   - Manejo de error `422`: mostrar el detalle por cliente/almacén en `MessageService`.
   - Eliminar el `forkJoin` cuando el endpoint esté disponible.

5. **Tests**
   - Llamada única a `createBulk`.
   - Navegación al primer detalle.
   - Error 422 con lista de errores.

---

## 5. Plan backend (`cashly-api`)

### Fase 1 — Filtro `paymentType`

1. Controller: nuevo param en `GET /api/customers` (y opcional en `/picker`).
2. Use case `ListCustomersUseCase`: propagar param.
3. Repositorio dominio + adapter + Spring Data:
   - `CREDIT` → `creditLimit > 0`.
   - `CASH` → `creditLimit <= 0`.
   - `null` → sin filtro.
4. Validar valor del enum y responder `400` si es inválido.
5. Tests: filtro crédito, contado, sin filtro, valor inválido.

### Fase 2 — `POST /api/invoices/bulk`

1. Request/response records.
2. `CreateBulkInvoicesUseCase` transaccional:
   - Cargar y validar clientes (existencia, activos, crédito si aplica).
   - Resolver productos y líneas una vez.
   - Validar stock agregado (`allocated × N`).
   - Por cada cliente: calcular `dueDate`, generar número, crear entidad y guardar.
   - Registrar actividad/auditoría por factura.
3. Controller con permiso `SALES_INVOICES_INVOICES_CREATE`.
4. Manejo de errores `422` con detalle por cliente/almacén.
5. Tests: happy path, cliente sin crédito, stock insuficiente, rollback total.

---

## 6. Orden de implementación

1. Backend Fase 1 (filtro `paymentType`) — desbloquea el frontend.
2. Frontend Fase 1 (diálogo + filtro + forma de pago por lote + vencimientos).
3. Backend Fase 2 (endpoint masivo).
4. Frontend Fase 2 (consumo del endpoint masivo).
5. Actualizar `docs/modules/invoices.md` y `docs/modules/customers.md` con los nuevos contratos.

---

## 7. Criterios de aceptación

- [ ] Al pulsar "Crear factura para varios clientes" primero se elige crédito o contado.
- [ ] Si es crédito, el selector solo muestra clientes con `paymentType = CREDIT` en todas las páginas.
- [ ] Si es contado, el selector muestra todos los clientes.
- [ ] Todas las facturas del lote usan la forma de pago elegida.
- [ ] Cada factura de crédito muestra y guarda el vencimiento calculado con los días de crédito de su cliente.
- [ ] Con 3 clientes y 5 unidades por factura, la UI muestra requerido total 15, no 5.
- [ ] Si el disponible es menor al requerido total, la línea se marca, aparece un aviso visible y no se permite crear el lote.
- [ ] La asignación por almacén no permite superar `available / N`.
- [ ] No se puede crear el lote sin haber elegido forma de pago.
- [ ] Si el backend masivo está disponible, el lote es atómico: o se crean todas o ninguna.
- [ ] Los mensajes visibles están en español y los textos de código en inglés.

---

## 8. Preguntas abiertas para backend

1. ¿El equipo prefiere implementar el endpoint masivo (`POST /api/invoices/bulk`) o mantener N `POST /api/invoices`? Se recomienda el masivo por atomicidad.
2. ¿El stock debe validarse de forma agregada al crear los borradores o solo al confirmar cada factura?
3. ¿Se permite facturar a crédito a un cliente con `creditLimit = 0`? La regla propuesta es no.
4. ¿El límite máximo de clientes por lote es 100 o hay otro valor operativo?
5. ¿El vencimiento debe seguir siendo calculado por el backend con `creditDays` del cliente, o el negocio requiere edición manual por cliente?
