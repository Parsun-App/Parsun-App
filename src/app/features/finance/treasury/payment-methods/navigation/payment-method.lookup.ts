import { map } from 'rxjs';
import { LookupColumn, LookupDefinition } from '@core/layouts/models/lookup-definition.model';
import { PaymentMethodApiService } from '@features/finance/treasury/payment-methods/services/api/payment-method-api.service';
import { documentListAction } from '@shared/models/document-list-action';
import {
  booleanLookupFilter,
  lookupOption,
  pageLookupResult,
} from '@shared/utils/navigation-lookup';

const ACTIVE_OPTIONS = [lookupOption('Activos', 'true'), lookupOption('Inactivos', 'false')];

const PAYMENT_METHOD_COLUMNS: readonly LookupColumn[] = [
  {
    key: 'code',
    label: 'finance.treasury.paymentmethods.code',
    width: '7rem',
    mono: true,
    muted: true,
  },
  { key: 'name', label: 'finance.treasury.paymentmethods.name', emphasis: true },
  { key: 'description', label: 'finance.treasury.paymentmethods.description', muted: true },
  {
    key: 'active',
    label: 'finance.billing.invoices.status',
    width: '7rem',
    badge: true,
  },
];

export const PAYMENT_METHOD_LOOKUP: LookupDefinition = {
  route: '/finance/treasury/payment-methods',
  columns: PAYMENT_METHOD_COLUMNS,
  load: (injector, query) => {
    const action = documentListAction(query.label);
    return injector
      .get(PaymentMethodApiService)
      .getAll({
        search: query.search || undefined,
        action: action === 'DELETE' ? 'DELETE' : undefined,
        page: query.page,
        size: query.size,
        active: booleanLookupFilter(query.filters['active']),
        orderBy: 'code',
        orderDir: 'asc',
      })
      .pipe(
        map((response) =>
          pageLookupResult(response, (item) => ({
            id: item.id,
            label: item.name,
            description: item.code,
            cells: {
              code: item.code,
              name: item.name,
              description: item.description ?? '',
              active: item.isActive ? 'Activo' : 'Inactivo',
            },
            badges: {
              active: { variant: item.isActive ? 'default' : 'secondary' },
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
    detail: (id: string) => ['/finance/treasury/payment-methods', id],
    edit: (id: string) => ['/finance/treasury/payment-methods', id, 'edit'],
  },
};
