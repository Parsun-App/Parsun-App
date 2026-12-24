import { map } from 'rxjs';
import { LookupColumn, LookupDefinition } from '@core/layouts/models/lookup-definition.model';
import { CategoryApiService } from '@features/catalog/categories/services/api/category-api.service';
import { documentListAction } from '@shared/models/document-list-action';
import {
  booleanLookupFilter,
  lookupOption,
  pageLookupResult,
} from '@shared/utils/navigation-lookup';

const ACTIVE_OPTIONS = [lookupOption('Activos', 'true'), lookupOption('Inactivos', 'false')];

const CATEGORY_COLUMNS: readonly LookupColumn[] = [
  { key: 'name', label: 'finance.treasury.paymentmethods.name', emphasis: true },
  { key: 'description', label: 'finance.treasury.paymentmethods.description', muted: true },
  {
    key: 'active',
    label: 'finance.billing.invoices.status',
    width: '7rem',
    badge: true,
  },
];

export const CATEGORY_LOOKUP: LookupDefinition = {
  route: '/catalog/categories',
  columns: CATEGORY_COLUMNS,
  load: (injector, query) => {
    const action = documentListAction(query.label);
    return injector
      .get(CategoryApiService)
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
            description: item.description ?? '',
            cells: {
              name: item.name,
              description: item.description ?? '',
              active: item.active ? 'Activo' : 'Inactivo',
            },
            badges: {
              active: { variant: item.active ? 'default' : 'secondary' },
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
    detail: (id: string) => ['/catalog/categories', id],
    edit: (id: string) => ['/catalog/categories', id, 'edit'],
  },
};
