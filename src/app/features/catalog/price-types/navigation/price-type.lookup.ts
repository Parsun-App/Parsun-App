import { map } from 'rxjs';
import { LookupColumn, LookupDefinition } from '@core/layouts/models/lookup-definition.model';
import { PriceTypeApiService } from '@features/catalog/price-types/services/api/price-type-api.service';
import { documentListAction } from '@shared/models/document-list-action';
import { pageLookupResult } from '@shared/utils/navigation-lookup';

const PRICE_TYPE_COLUMNS: readonly LookupColumn[] = [
  { key: 'name', label: 'finance.treasury.paymentmethods.name', emphasis: true },
  {
    key: 'active',
    label: 'finance.billing.invoices.status',
    width: '8rem',
    badge: true,
  },
];

export const PRICE_TYPE_LOOKUP: LookupDefinition = {
  route: '/catalog/price-types',
  columns: PRICE_TYPE_COLUMNS,
  load: (injector, query) => {
    const action = documentListAction(query.label);
    return injector
      .get(PriceTypeApiService)
      .getAll({
        search: query.search || undefined,
        action: action === 'DELETE' ? 'DELETE' : undefined,
        page: query.page,
        size: query.size,
        orderBy: 'name',
        orderDir: 'asc',
      })
      .pipe(
        map((response) =>
          pageLookupResult(response, (item) => ({
            id: item.id,
            label: item.name,
            description: item.active ? 'Activo' : 'Inactivo',
            cells: {
              name: item.name,
              active: item.active ? 'Activo' : 'Inactivo',
            },
            badges: {
              active: { variant: item.active ? 'default' : 'secondary' },
            },
          })),
        ),
      );
  },
  filters: () => [],
  recordRoutes: {
    detail: (id: string) => ['/catalog/price-types', id],
    edit: (id: string) => ['/catalog/price-types', id, 'edit'],
  },
};
