import { map } from 'rxjs';
import { LookupColumn, LookupDefinition } from '@core/layouts/models/lookup-definition.model';
import { CreditNoteApiService } from '@features/sales/invoices/credit-notes/services/api/credit-note-api.service';
import { documentListAction } from '@shared/models/document-list-action';
import {
  lookupDescription,
  pageLookupResult,
  textLookupFilter,
} from '@shared/utils/navigation-lookup';

const CREDIT_NOTE_COLUMNS: readonly LookupColumn[] = [
  { key: 'number', label: 'analytics.dashboard.number', width: '9rem', mono: true, emphasis: true },
  { key: 'customer', label: 'shared.customer' },
  { key: 'invoice', label: 'shared.invoice', width: '9rem', mono: true, muted: true },
  { key: 'amount', label: 'shared.amount', width: '8rem', alignRight: true, format: 'currency' },
];

export const CREDIT_NOTE_LOOKUP: LookupDefinition = {
  route: '/sales/credit-notes',
  columns: CREDIT_NOTE_COLUMNS,
  load: (injector, query) => {
    const action = documentListAction(query.label);
    return injector
      .get(CreditNoteApiService)
      .getAll({
        action: action === 'DELETE' ? 'DELETE' : undefined,
        search: query.search || undefined,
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
            label: item.noteNumber,
            description: lookupDescription(item.customerName, item.invoiceNumber),
            cells: {
              number: item.noteNumber,
              customer: item.customerName ?? '',
              invoice: item.invoiceNumber ?? '',
              amount: String(item.amount),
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
    detail: (id: string) => ['/sales/credit-notes', id],
    edit: (id: string) => ['/sales/credit-notes', id, 'edit'],
  },
};
