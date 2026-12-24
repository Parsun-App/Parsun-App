import { map } from 'rxjs';
import { LookupColumn, LookupDefinition } from '@core/layouts/models/lookup-definition.model';
import { QuoteApiService } from '@features/sales/quotes/services/api/quote-api.service';
import {
  QUOTE_DEFAULT_FILTER_STATUSES,
  QUOTE_STATUS_LABELS,
  QuoteStatus,
} from '@features/sales/quotes/models/enums/quote-status.enum';
import { quoteStatusVariant } from '@features/sales/quotes/models/quote-status.presentation';
import { documentListAction } from '@shared/models/document-list-action';
import {
  arrayLookupFilter,
  lookupDescription,
  lookupStatusKey,
  pageLookupResult,
  textLookupFilter,
} from '@shared/utils/navigation-lookup';

const option = (label: string, value: string) => ({ label, value });

const QUOTE_STATUS_OPTIONS = [
  option(QUOTE_STATUS_LABELS[QuoteStatus.DRAFT], QuoteStatus.DRAFT),
  ...Object.values(QuoteStatus)
    .filter((status) => status !== QuoteStatus.DRAFT && status !== QuoteStatus.CANCELLED)
    .map((status) => option(QUOTE_STATUS_LABELS[status], status)),
];

const QUOTE_COLUMNS: readonly LookupColumn[] = [
  { key: 'number', label: 'analytics.dashboard.number', width: '9rem', mono: true, emphasis: true },
  { key: 'customer', label: 'shared.customer' },
  {
    key: 'status',
    label: 'finance.billing.invoices.status',
    width: '11rem',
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

export const QUOTE_LOOKUP: LookupDefinition = {
  route: '/sales/quotes',
  columns: QUOTE_COLUMNS,
  load: (injector, query) => {
    const api = injector.get(QuoteApiService);
    const action = documentListAction(query.label);
    const statuses =
      query.label === 'Asignar stock'
        ? [QuoteStatus.CUSTOMER_DRAFT]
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
            label: item.quoteNumber,
            description: lookupDescription(item.customerName, lookupStatusKey(item.status)),
            disabled:
              (query.label === 'Convertir a pedido' || query.label === 'Convertir a factura') &&
              item.status === QuoteStatus.CUSTOMER_DRAFT &&
              !item.stockAssigned,
            data: item,
            cells: {
              number: item.quoteNumber,
              customer: item.customerName,
              status: lookupStatusKey(item.status),
              amount: String(item.subtotal),
              date: item.createdAt,
            },
            badges: {
              status: { variant: quoteStatusVariant(item.status) },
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
      options: QUOTE_STATUS_OPTIONS,
      defaultValue:
        sources.actionLabel === 'Asignar stock'
          ? [QuoteStatus.CUSTOMER_DRAFT]
          : [...QUOTE_DEFAULT_FILTER_STATUSES],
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
    detail: (id: string) => ['/sales/quotes', id],
    edit: (id: string) => ['/sales/quotes', id, 'edit'],
  },
};
