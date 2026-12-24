import { map } from 'rxjs';
import { LookupColumn, LookupDefinition } from '@core/layouts/models/lookup-definition.model';
import { AccessManagementService } from '@features/platform/auth/authorization/services/access-management.service';
import { documentListAction } from '@shared/models/document-list-action';
import { arrayLookupResult, lookupOption, textLookupFilter } from '@shared/utils/navigation-lookup';

const ACTIVE_OPTIONS = [
  lookupOption('Todos', ''),
  lookupOption('Activos', 'true'),
  lookupOption('Inactivos', 'false'),
];

const ROLE_COLUMNS: readonly LookupColumn[] = [
  { key: 'name', label: 'finance.treasury.paymentmethods.name', emphasis: true },
  { key: 'description', label: 'finance.treasury.paymentmethods.description', muted: true },
  {
    key: 'active',
    label: 'finance.billing.invoices.status',
    width: '7rem',
    badge: true,
  },
];

export const ROLE_LOOKUP: LookupDefinition = {
  route: '/platform/roles',
  columns: ROLE_COLUMNS,
  load: (injector, query) => {
    const action = documentListAction(query.label);
    const active = textLookupFilter(query.filters['active']);
    return injector
      .get(AccessManagementService)
      .roles(action === 'DELETE' ? 'DELETE' : undefined)
      .pipe(
        map((items) =>
          arrayLookupResult(
            active ? items.filter((item) => String(item.active) === active) : items,
            (item) => ({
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
            }),
            query.search,
            query.page,
            query.size,
          ),
        ),
      );
  },
  filters: () => [
    {
      key: 'active',
      label: 'finance.billing.invoices.status',
      options: ACTIVE_OPTIONS,
      defaultValue: '',
    },
  ],
  recordRoutes: {
    detail: (id: string) => ['/platform/roles', id],
    edit: (id: string) => ['/platform/roles', id, 'edit'],
  },
};
