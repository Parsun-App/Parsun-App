import { map } from 'rxjs';
import { LookupColumn, LookupDefinition } from '@core/layouts/models/lookup-definition.model';
import { WarehouseApiService } from '@features/inventory/warehouses/services/api/warehouse-api.service';
import { documentListAction } from '@shared/models/document-list-action';
import {
  booleanLookupFilter,
  lookupOption,
  pageLookupResult,
} from '@shared/utils/navigation-lookup';

const ACTIVE_OPTIONS = [lookupOption('Activos', 'true'), lookupOption('Inactivos', 'false')];

const WAREHOUSE_COLUMNS: readonly LookupColumn[] = [
  { key: 'name', label: 'finance.treasury.paymentmethods.name', emphasis: true },
  { key: 'state', label: 'finance.billing.invoices.status' },
  { key: 'municipality', label: 'inventory.warehouses.municipality' },
  { key: 'active', label: 'inventory.warehouses.active', width: '7rem' },
];

export const WAREHOUSE_LOOKUP: LookupDefinition = {
  route: '/inventory/warehouses',
  columns: WAREHOUSE_COLUMNS,
  load: (injector, query) => {
    const action = documentListAction(query.label);
    return injector
      .get(WarehouseApiService)
      .getAll({
        search: query.search || undefined,
        action: action === 'DELETE' ? 'DELETE' : undefined,
        page: query.page,
        size: query.size,
        active: booleanLookupFilter(query.filters['active']),
        orderBy: 'name',
        orderDir: 'asc',
      })
      .pipe(
        map((response) =>
          pageLookupResult(response, (item) => ({
            id: item.id,
            label: item.name,
            description: [item.state, item.municipality].filter(Boolean).join(' · '),
            data: item,
            cells: {
              name: item.name,
              state: item.state,
              municipality: item.municipality,
              active: item.active ? 'Activo' : 'Inactivo',
            },
          })),
        ),
      );
  },
  filters: () => [
    {
      key: 'active',
      label: 'finance.billing.invoices.status',
      options: ACTIVE_OPTIONS,
      defaultValue: 'true',
    },
  ],
  recordRoutes: {
    detail: (id: string) => ['/inventory/warehouses', id],
    edit: (id: string) => ['/inventory/warehouses', id, 'edit'],
  },
};
