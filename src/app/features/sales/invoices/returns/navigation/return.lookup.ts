import { map } from 'rxjs';
import { LookupColumn, LookupDefinition } from '@core/layouts/models/lookup-definition.model';
import { ReturnApiService } from '@features/sales/invoices/returns/services/api/return-api.service';
import { documentListAction } from '@shared/models/document-list-action';
import {
  lookupDescription,
  pageLookupResult,
  textLookupFilter,
} from '@shared/utils/navigation-lookup';

const RETURN_COLUMNS: readonly LookupColumn[] = [
  { key: 'number', label: 'analytics.dashboard.number', width: '9rem', mono: true, emphasis: true },
  { key: 'customer', label: 'shared.customer' },
  { key: 'invoice', label: 'shared.invoice', width: '9rem', mono: true, muted: true },
  { key: 'amount', label: 'shared.amount', width: '8rem', alignRight: true },
  { key: 'type', label: 'shared.type', width: '8rem' },
];

export const RETURN_LOOKUP: LookupDefinition = {
  route: '/sales/returns',
  columns: RETURN_COLUMNS,
  load: (injector, query) => {
    const action = documentListAction(query.label);
    return injector
      .get(ReturnApiService)
      .getAll({
        search: query.search || undefined,
        action: action === 'DELETE' ? 'DELETE' : undefined,
        dateFrom: textLookupFilter(query.filters['dateFrom']),
        dateTo: textLookupFilter(query.filters['dateTo']),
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
            description: lookupDescription(item.customerName, item.invoiceNumber),
            cells: {
              number: item.returnNumber,
              customer: item.customerName,
              invoice: item.invoiceNumber,
              amount: String(item.totalAmount),
              type: item.returnType,
            },
          })),
        ),
      );
  },
  filters: () => [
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
    detail: (id: string) => ['/sales/returns', id],
    edit: (id: string) => ['/sales/returns', id, 'edit'],
  },
};
