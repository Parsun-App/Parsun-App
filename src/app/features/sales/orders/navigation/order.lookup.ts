import { map } from 'rxjs';
import { LookupColumn, LookupDefinition } from '@core/layouts/models/lookup-definition.model';
import { OrderApiService } from '@features/sales/orders/services/api/order-api.service';
import {
  ORDER_DEFAULT_FILTER_STATUSES,
  ORDER_STATUS_LABELS,
  OrderStatus,
} from '@features/sales/orders/models/enums/order-status.enum';
import { orderStatusVariant } from '@features/sales/orders/models/order-status.presentation';
import { documentListAction } from '@shared/models/document-list-action';
import {
  arrayLookupFilter,
  lookupDescription,
  lookupStatusKey,
  pageLookupResult,
  textLookupFilter,
} from '@shared/utils/navigation-lookup';

const option = (label: string, value: string) => ({ label, value });

const ORDER_STATUS_OPTIONS = Object.values(OrderStatus).map((status) =>
  option(ORDER_STATUS_LABELS[status], status),
);

const ORDER_COLUMNS: readonly LookupColumn[] = [
  { key: 'number', label: 'analytics.dashboard.number', width: '9rem', mono: true, emphasis: true },
  { key: 'customer', label: 'shared.customer' },
  {
    key: 'status',
    label: 'finance.billing.invoices.status',
    width: '10rem',
    translate: true,
    badge: true,
  },
  {
    key: 'amount',
    label: 'shared.amount',
    width: '9rem',
    format: 'currency',
    alignRight: true,
    mono: true,
  },
  { key: 'date', label: 'finance.billing.invoices.date', width: '8rem', format: 'date' },
];

export const ORDER_LOOKUP: LookupDefinition = {
  route: '/sales/orders',
  columns: ORDER_COLUMNS,
  load: (injector, query) => {
    const api = injector.get(OrderApiService);
    const action = documentListAction(query.label);
    const statuses =
      query.label === 'Asignar stock'
        ? [OrderStatus.CUSTOMER_DRAFT]
        : action
          ? undefined
          : arrayLookupFilter(query.filters['status']);
    return api
      .getAll({
        page: query.page,
        size: query.size,
        search: query.search || undefined,
        action,
        ...(statuses ? { statuses } : {}),
        dateFrom: textLookupFilter(query.filters['dateFrom']),
        dateTo: textLookupFilter(query.filters['dateTo']),
        orderBy: 'createdAt',
        orderDir: 'desc',
      })
      .pipe(
        map((response) =>
          pageLookupResult(response, (item) => ({
            id: item.id,
            label: item.orderNumber,
            description: lookupDescription(item.customerAlias, lookupStatusKey(item.status)),
            disabled:
              query.label === 'Confirmar' &&
              item.status === OrderStatus.CUSTOMER_DRAFT &&
              !item.stockAssigned,
            data: item,
            cells: {
              number: item.orderNumber,
              customer: item.customerAlias,
              status: lookupStatusKey(item.status),
              amount: String(item.totalAmount),
              date: item.createdAt,
            },
            badges: {
              status: { variant: orderStatusVariant(item.status) },
            },
          })),
        ),
      );
  },
  filters: (sources) => [
    {
      key: 'status',
      label: 'navigation.filters.status',
      kind: 'multiselect',
      options: ORDER_STATUS_OPTIONS,
      defaultValue:
        sources.actionLabel === 'Asignar stock'
          ? [OrderStatus.CUSTOMER_DRAFT]
          : [...ORDER_DEFAULT_FILTER_STATUSES],
    },
    {
      key: 'dateFrom',
      label: 'shared.dateFrom',
      kind: 'date',
      defaultValue: '',
    },
    {
      key: 'dateTo',
      label: 'shared.dateTo',
      kind: 'date',
      defaultValue: '',
    },
  ],
  recordRoutes: {
    detail: (id: string) => ['/sales/orders', id],
    edit: (id: string) => ['/sales/orders', id, 'edit'],
  },
};
