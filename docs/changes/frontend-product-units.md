# Frontend — Unidades de medida por producto

## Contexto

El backend ya expone:

- Catálogo completo de unidades de medida para productos con stock.
- Presets por tipo de empresa.
- Configuración de unidades habilitadas por empresa.
- `baseUnit` en el producto.

Los empaques (`bulto`, `caja`, etc.) siguen siendo **productos compuestos**. No se creó una tabla de presentaciones.

---

## 1. Endpoints

### `GET /api/company/units`

Permiso: `COMPANY_VIEW`

```json
{
  "preset": "RETAIL",
  "enabledUnits": ["UNIT", "KG", "G", "L", "ML", "M", "CM", "M2"],
  "availableUnits": [
    {
      "code": "UNIT",
      "label": "Unidad",
      "symbol": "u",
      "kind": "COUNT",
      "allowsDecimals": false
    },
    {
      "code": "KG",
      "label": "Kilogramo",
      "symbol": "kg",
      "kind": "WEIGHT",
      "allowsDecimals": true
    }
  ]
}
```

### `GET /api/company/units/presets`

Permiso: `COMPANY_VIEW`

```json
[
  {
    "code": "CONSTRUCTION",
    "label": "Construcción / Ferretería",
    "units": ["UNIT", "KG", "G", "L", "ML", "M", "CM", "MM", "M2", "M3", "T", "IN", "FT", "YD"]
  }
]
```

### `PUT /api/company/units`

Permiso: `COMPANY_EDIT`

```json
{
  "preset": "CONSTRUCTION",
  "units": ["UNIT", "KG", "M2", "M3"]
}
```

- `units` vacío o ausente → usa las unidades recomendadas del preset.
- `UNIT` siempre queda habilitada.
- Devuelve el mismo formato que `GET /api/company/units`.
- Unidad desconocida → `400`.

### Producto

`POST /api/products` acepta:

```json
{
  "name": "Harina",
  "categoryId": "uuid",
  "composite": false,
  "baseUnit": "KG",
  "purchasePrice": 10,
  "taxRate": 0,
  "productPrices": [],
  "components": []
}
```

- `baseUnit` es opcional; si no se envía, el backend usa `UNIT`.
- Debe estar entre las unidades habilitadas de la empresa; si no, `400`.
- `PUT /api/products/{id}` **no** cambia `baseUnit`. La unidad base es inmutable después de crear el producto.
- `GET /api/products` y `GET /api/products/{id}` devuelven `baseUnit`.

---

## 2. Presets

| Código         | Nombre                     | Unidades recomendadas                                                            |
| -------------- | -------------------------- | -------------------------------------------------------------------------------- |
| `RETAIL`       | Comercio / Retail          | `UNIT`, `KG`, `G`, `L`, `ML`, `M`, `CM`, `M2`                                    |
| `CONSTRUCTION` | Construcción / Ferretería  | `UNIT`, `KG`, `G`, `L`, `ML`, `M`, `CM`, `MM`, `M2`, `M3`, `T`, `IN`, `FT`, `YD` |
| `FOOD`         | Alimentos / Abarrotes      | `UNIT`, `KG`, `G`, `L`, `ML`, `LB`, `OZ`, `GAL`                                  |
| `TEXTILE`      | Textil / Confección        | `UNIT`, `M`, `CM`, `MM`, `M2`, `KG`, `G`, `YD`, `IN`, `FT`                       |
| `PHARMA`       | Farmacia / Química         | `UNIT`, `MG`, `G`, `KG`, `ML`, `L`, `OZ`                                         |
| `INDUSTRIAL`   | Metalmecánica / Industrial | `UNIT`, `KG`, `G`, `T`, `M`, `CM`, `MM`, `M2`, `M3`, `L`, `ML`                   |
| `AGRO`         | Agro / Granos              | `KG`, `G`, `T`, `LB`, `OZ`, `L`, `ML`                                            |
| `FUEL`         | Lubricantes / Combustibles | `L`, `ML`, `GAL`, `QT`, `PT`, `FLOZ`                                             |
| `OFFICE`       | Papelería / Oficina        | `UNIT`, `KG`, `G`, `M`, `CM`                                                     |
| `CUSTOM`       | Personalizado              | `UNIT`                                                                           |

`UNIT` se agrega siempre aunque el preset no la incluya.

---

## 3. Pantalla de configuración de empresa

Ruta sugerida: `Configuración → Unidades`.

1. Cargar `GET /api/company/units` y `GET /api/company/units/presets`.
2. Mostrar los presets como tarjetas.
3. Al elegir un preset, pre-marcar sus unidades recomendadas.
4. Mostrar el catálogo completo agrupado por `kind`:
   - `COUNT` → Conteo
   - `WEIGHT` → Peso
   - `VOLUME` → Volumen
   - `LENGTH` → Longitud
   - `AREA` → Superficie
5. `UNIT` debe estar marcada y deshabilitada (no se puede quitar).
6. Guardar con `PUT /api/company/units`.
7. Mostrar error si el backend responde `400`.

---

## 4. Formulario de producto

1. Cargar `GET /api/company/units`.
2. Construir el selector de unidad base:
   - Opciones = `availableUnits` filtradas por `enabledUnits`.
   - Mostrar `label` y `symbol`.
3. En creación, el campo es obligatorio y se envía como `baseUnit`.
4. En edición, mostrar la unidad actual como solo lectura.
5. En listado y detalle, mostrar la unidad (`label` o `symbol`).

### Regla de cantidad

Usar `allowsDecimals` de la unidad:

- `allowsDecimals = false` → input entero, `step = 1`, sin decimales.
- `allowsDecimals = true` → input decimal, `step = 0.001`.

Esto aplica a:

- Líneas de orden.
- Líneas de cotización.
- Líneas de factura.
- Devoluciones.
- Compras.
- Ajustes de stock.

> Nota: el backend almacena `decimal(15,4)` en todas las cantidades. La restricción de enteros para `UNIT` en documentos es una validación de frontend en esta fase. La validación backend se implementará en una fase posterior.

---

## 5. Tipos TypeScript sugeridos

```ts
export type UnitKind = 'COUNT' | 'WEIGHT' | 'VOLUME' | 'LENGTH' | 'AREA';

export interface UnitOption {
  code: string;
  label: string;
  symbol: string;
  kind: UnitKind;
  allowsDecimals: boolean;
}

export interface CompanyUnits {
  preset: string;
  enabledUnits: string[];
  availableUnits: UnitOption[];
}

export interface UnitPreset {
  code: string;
  label: string;
  units: string[];
}

export interface UpdateCompanyUnits {
  preset: string;
  units: string[];
}
```

---

## 6. Servicio Angular sugerido

```ts
@Injectable({ providedIn: 'root' })
export class CompanyUnitsApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = '/api/company/units';

  get(): Observable<CompanyUnits> {
    return this.http.get<CompanyUnits>(this.baseUrl);
  }

  presets(): Observable<UnitPreset[]> {
    return this.http.get<UnitPreset[]>(`${this.baseUrl}/presets`);
  }

  update(data: UpdateCompanyUnits): Observable<CompanyUnits> {
    return this.http.put<CompanyUnits>(this.baseUrl, data);
  }
}
```

---

## 7. Venta por lote

Solo aplica a productos con `baseUnit = "UNIT"`.

El producto puede configurarse para venderse también por lote:

```json
{
  "sellByLot": true,
  "lotType": "BOX",
  "unitsPerLot": 5
}
```

Significa: `1 caja = 5 unidades`.

### Tipos de lote

| Código      | Nombre      |
| ----------- | ----------- |
| `BOX`       | Caja        |
| `BAG`       | Bolsa       |
| `PACK`      | Bulto       |
| `SACK`      | Saco        |
| `CASE`      | Caja máster |
| `ROLL`      | Rollo       |
| `PALLET`    | Pallet      |
| `CONTAINER` | Contenedor  |
| `DOZEN`     | Docena      |
| `PAIR`      | Par         |
| `OTHER`     | Otro        |

Reglas:

- `sellByLot = true` solo si `baseUnit = "UNIT"`.
- `lotType` es obligatorio cuando `sellByLot = true`.
- `unitsPerLot` debe ser mayor que cero.
- Si `sellByLot = false`, `lotType` y `unitsPerLot` se ignoran.

### En el formulario de producto

- Si la unidad es `UNIT`, mostrar:
  ```text
  [x] Vender también por lote
      Tipo de lote: [Caja ▼]
      Unidades por lote: [5]
  ```
- Si la unidad no es `UNIT`, no mostrar esa opción.

### En las líneas de venta, compra, cotización y orden

Las líneas aceptan `sellByLot`:

```json
{
  "productId": "uuid",
  "sellByLot": true,
  "quantity": 2,
  "unitPrice": 50,
  "warehouseAllocations": [{ "warehouseId": "uuid", "allocated": 2 }]
}
```

Cuando `sellByLot = true`:

- `quantity` y `warehouseAllocations[].allocated` van en **lotes**.
- El backend calcula `baseQuantity = quantity × unitsPerLot`.
- El stock se mueve en `baseQuantity`.
- La línea guarda snapshot de `lotType`, `unitsPerLot` y `baseQuantity`.

Ejemplo: 2 cajas de 5 unidades.

```text
quantity      = 2
unitsPerLot   = 5
baseQuantity  = 10
stock         = 10 unidades
```

Si `sellByLot` no se envía o es `false`, todo funciona como antes: cantidades en unidad base.

Aplica a:

- Facturas (`POST /api/invoices` y `POST /api/invoices/bulk`).
- Órdenes (`POST /api/orders`).
- Cotizaciones (`POST /api/quotes` y edición).
- Compras (`POST /api/purchases` y edición).

La conversión de cotización a orden conserva la configuración del lote.

### Respuesta de líneas

Las líneas devuelven:

```json
{
  "quantity": 2,
  "sellByLot": true,
  "lotType": "BOX",
  "unitsPerLot": 5,
  "baseQuantity": 10
}
```

La UI puede mostrar:

```text
2 cajas (10 unidades)
```

No se crean productos compuestos para los lotes. El lote es solo una configuración del mismo producto.

## 8. Criterios de aceptación

- [ ] La empresa puede elegir un preset y ve sus unidades pre-marcadas.
- [ ] La empresa puede marcar/desmarcar cualquier unidad del catálogo.
- [ ] `UNIT` no se puede desmarcar.
- [ ] Al guardar, se llama `PUT /api/company/units`.
- [ ] Al crear un producto, solo aparecen las unidades habilitadas.
- [ ] El producto se crea con `baseUnit`.
- [ ] El listado y detalle muestran la unidad.
- [ ] Las cantidades de productos `UNIT` son enteras en la UI.
- [ ] Las cantidades de productos de medida permiten decimales.
- [ ] Solo los productos `UNIT` permiten configurar venta por lote.
- [ ] Se puede elegir tipo de lote (`BOX`, `BAG`, `PACK`, etc.) y unidades por lote.
- [ ] Al vender o comprar por lote, la línea envía `sellByLot: true` y la cantidad en lotes.
- [ ] La respuesta muestra `lotType`, `unitsPerLot` y `baseQuantity`.
- [ ] El stock se refleja en unidades base.
- [ ] No se crean productos compuestos para los lotes.
