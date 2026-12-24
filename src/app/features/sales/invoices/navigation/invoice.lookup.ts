import { map } from 'rxjs';
import { LookupColumn, LookupDefinition } from '@core/layouts/models/lookup-definition.model';
import { InvoiceApiService } from '@features/sales/invoices/services/api/invoice-api.service';
import {
  DEFAULT_INVOICE_LIST_STATUSES,
  INVOICE_STATUS_LABELS,
  InvoiceStatus,
  invoiceActionAllowed,
} from '@features/sales/invoices/models/enums/invoice-status.enum';
import {
  PAYMENT_TYPE_LABELS,
  PaymentType,
} from '@features/sales/invoices/models/enums/payment-type.enum';
import { invoiceStatusVariant } from '@features/sales/invoices/models/invoice-status.presentation';
import { documentListAction } from '@shared/models/document-list-action';
import {
  arrayLookupFilter,
  lookupDescription,
  lookupStatusKey,
  pageLookupResult,
  textLookupFilter,
} from '@shared/utils/navigation-lookup';

const option = (label: string, value: string) => ({ label, value });

const INVOICE_STATUS_OPTIONS = Object.values(InvoiceStatus).map((status) =>
  option(INVOICE_STATUS_LABELS[status], status),
);

const PAYMENT_TYPE_OPTIONS = [
  option('Todos los tipos', ''),
  ...Object.values(PaymentType).map((paymentType) =>
    option(PAYMENT_TYPE_LABELS[paymentType], paymentType),
  ),
];

const DUE_STATUS_OPTIONS = [
  option('Todas las fechas', ''),
  option('Vencidas', 'OVERDUE'),
  option('Al día', 'CURRENT'),
];

const RETURN_STATUS_OPTIONS = [
  option('Sin devolución', 'NONE'),
  option('Parcialmente Devuelta', 'PARTIAL'),
  option('Totalmente Devuelta', 'FULL'),
];

const INVOICE_COLUMNS: readonly LookupColumn[] = [
  { key: 'number', label: 'analytics.dashboard.number', width: '9rem', mono: true, emphasis: true },
  { key: 'customer', label: 'shared.customer' },
  {
    key: 'paymentType',
    label: 'finance.billing.invoices.paymentType',
    width: '9rem',
    translate: true,
    badge: true,
  },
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

const paymentTypeKey = (paymentType: PaymentType): string =>
  paymentType === PaymentType.CASH ? 'navigation.options.cash' : 'navigation.options.credit';

export const INVOICE_LOOKUP: LookupDefinition = {
  route: '/sales/invoices',
  columns: INVOICE_COLUMNS,
  load: (injector, query) => {
    const api = injector.get(InvoiceApiService);
    const action = documentListAction(query.label);
    const listAction = action === 'CANCEL' ? undefined : action;
    const statuses = listAction
      ? undefined
      : (arrayLookupFilter(query.filters['status']) ?? [...DEFAULT_INVOICE_LIST_STATUSES]);
    return api
      .getAll({
        page: query.page,
        size: query.size,
        search: query.search || undefined,
        action: listAction,
        ...(statuses ? { statuses } : {}),
        returnStatus: arrayLookupFilter(query.filters['returnStatus']),
        customerId: textLookupFilter(query.filters['customerId']),
        dueStatus: textLookupFilter(query.filters['dueStatus']) as
          | 'OVERDUE'
          | 'CURRENT'
          | undefined,
        paymentType: textLookupFilter(query.filters['paymentType']),
        dateFrom: textLookupFilter(query.filters['dateFrom']),
        dateTo: textLookupFilter(query.filters['dateTo']),
        orderBy: 'createdAt',
        orderDir: 'desc',
      })
      .pipe(
        map((response) =>
          pageLookupResult(response, (item) => ({
            id: item.id,
            label: item.invoiceNumber,
            description: lookupDescription(item.customerName, lookupStatusKey(item.status)),
            disabled: !invoiceActionAllowed(query.label, item.status),
            data: item,
            cells: {
              number: item.invoiceNumber,
              customer: item.customerName,
              paymentType: paymentTypeKey(item.paymentType),
              status: lookupStatusKey(item.status),
              amount: String(item.total),
              date: item.issueDate ?? item.createdAt,
            },
            badges: {
              paymentType: { variant: 'label' },
              status: { variant: invoiceStatusVariant(item.status) },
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
      options: INVOICE_STATUS_OPTIONS,
      defaultValue: [...DEFAULT_INVOICE_LIST_STATUSES],
    },
    {
      key: 'paymentType',
      label: 'navigation.filters.paymentType',
      options: PAYMENT_TYPE_OPTIONS,
      defaultValue: '',
    },
    {
      key: 'dueStatus',
      label: 'navigation.filters.dueStatus',
      options: DUE_STATUS_OPTIONS,
      defaultValue: '',
    },
    {
      key: 'returnStatus',
      label: 'navigation.filters.returnStatus',
      kind: 'multiselect',
      options: RETURN_STATUS_OPTIONS,
      defaultValue: [],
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
    detail: (id: string) => ['/sales/invoices', id],
    edit: (id: string) => ['/sales/invoices', id, 'edit'],
  },
};
