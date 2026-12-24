import { map } from 'rxjs';
import { LookupColumn, LookupDefinition } from '@core/layouts/models/lookup-definition.model';
import { PurchaseApiService } from '@features/procurement/purchases/services/api/purchase-api.service';
import {
  PURCHASE_DEFAULT_FILTER_STATUSES,
  PURCHASE_STATUS_LABELS,
  PurchaseStatus,
} from '@features/procurement/purchases/models/enums/purchase-status.enum';
import { purchaseStatusVariant } from '@features/procurement/purchases/models/purchase-status.presentation';
import { documentListAction } from '@shared/models/document-list-action';
import {
  arrayLookupFilter,
  lookupDescription,
  lookupStatusKey,
  pageLookupResult,
  textLookupFilter,
} from '@shared/utils/navigation-lookup';

const option = (label: string, value: string) => ({ label, value });

const PURCHASE_STATUS_OPTIONS = [
  option(PURCHASE_STATUS_LABELS[PurchaseStatus.DRAFT], PurchaseStatus.DRAFT),
  ...Object.values(PurchaseStatus)
    .filter((status) => status !== PurchaseStatus.DRAFT)
    .map((status) => option(PURCHASE_STATUS_LABELS[status], status)),
];

const PURCHASE_COLUMNS: readonly LookupColumn[] = [
  { key: 'number', label: 'analytics.dashboard.number', width: '9rem', mono: true, emphasis: true },
  { key: 'supplier', label: 'procurement.purchases.supplier2' },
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

export const PURCHASE_LOOKUP: LookupDefinition = {
  route: '/procurement/purchases',
  columns: PURCHASE_COLUMNS,
  load: (injector, query) => {
    const api = injector.get(PurchaseApiService);
    const action = documentListAction(query.label);
    const listAction = action === 'CANCEL' ? undefined : action;
    return api
      .getAll({
        page: query.page,
        size: query.size,
        search: query.search || undefined,
        action: listAction,
        ...(listAction ? {} : { statuses: arrayLookupFilter(query.filters['status']) }),
        dateFrom: textLookupFilter(query.filters['dateFrom']),
        dateTo: textLookupFilter(query.filters['dateTo']),
        orderBy: 'createdAt',
        orderDir: 'desc',
      })
      .pipe(
        map((response) =>
          pageLookupResult(response, (item) => ({
            id: item.id,
            label: item.purchaseNumber,
            description: lookupDescription(item.supplierName, lookupStatusKey(item.status)),
            data: item,
            cells: {
              number: item.purchaseNumber,
              supplier: item.supplierName,
              status: lookupStatusKey(item.status),
              amount: String(item.subtotal),
              date: item.createdAt,
            },
            badges: {
              status: { variant: purchaseStatusVariant(item.status) },
            },
          })),
        ),
      );
  },
  filters: () => [
    {
      key: 'status',
      label: 'navigation.filters.status',
      kind: 'multiselect',
      options: PURCHASE_STATUS_OPTIONS,
      defaultValue: [...PURCHASE_DEFAULT_FILTER_STATUSES],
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
    detail: (id: string) => ['/procurement/purchases', id],
    edit: (id: string) => ['/procurement/purchases', id, 'edit'],
  },
};
