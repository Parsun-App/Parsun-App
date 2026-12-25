import { map } from 'rxjs';
import { LookupColumn, LookupDefinition } from '@core/layouts/models/lookup-definition.model';
import { PurchaseReturnApiService } from '@features/procurement/purchase-returns/services/api/purchase-return-api.service';
import {
  lookupDescription,
  pageLookupResult,
  textLookupFilter,
} from '@shared/utils/navigation-lookup';

const PURCHASE_RETURN_COLUMNS: readonly LookupColumn[] = [
  { key: 'number', label: 'analytics.dashboard.number', width: '9rem', mono: true, emphasis: true },
  {
    key: 'purchase',
    label: 'procurement.purchases.purchaseNumber',
    width: '9rem',
    mono: true,
    muted: true,
  },
  { key: 'supplier', label: 'procurement.purchases.supplier2' },
  { key: 'type', label: 'shared.type', width: '9rem', badge: true },
  { key: 'amount', label: 'shared.amount', width: '8rem', alignRight: true, format: 'currency' },
];

export const PURCHASE_RETURN_LOOKUP: LookupDefinition = {
  route: '/procurement/purchase-returns',
  columns: PURCHASE_RETURN_COLUMNS,
  load: (injector, query) =>
    injector
      .get(PurchaseReturnApiService)
      .getAll({
        search: query.search || undefined,
        dateFrom: textLookupFilter(query.filters['dateFrom']),
        dateTo: textLookupFilter(query.filters['dateTo']),
        returnType: textLookupFilter(query.filters['returnType']),
        orderBy: 'createdAt',
        orderDir: 'desc',
        page: query.page,
        size: query.size,
      })
      .pipe(
        map((response) =>
          pageLookupResult(response, (item) => ({
            id: item.id,
            label: item.returnNumber,
            description: lookupDescription(item.supplierName, item.purchaseNumber),
            badges: {
              type: { variant: item.returnType === 'AUTOMATIC' ? 'warning' : 'info' },
            },
            cells: {
              number: item.returnNumber,
              purchase: item.purchaseNumber,
              supplier: item.supplierName,
              type: item.returnType === 'AUTOMATIC' ? 'Automática' : 'Manual',
              amount: String(item.total),
            },
          })),
        ),
      ),
  filters: () => [
    { key: 'dateFrom', label: 'shared.dateFrom', kind: 'date', defaultValue: '' },
    { key: 'dateTo', label: 'shared.dateTo', kind: 'date', defaultValue: '' },
    {
      key: 'returnType',
      label: 'shared.type',
      kind: 'select',
      options: [
        { label: 'Automática', value: 'AUTOMATIC' },
        { label: 'Manual', value: 'MANUAL' },
      ],
      defaultValue: '',
    },
  ],
  recordRoutes: {
    detail: (id: string) => ['/procurement/purchase-returns', id],
    edit: (id: string) => ['/procurement/purchase-returns', id],
  },
};
