import { map } from 'rxjs';
import { LookupColumn, LookupDefinition } from '@core/layouts/models/lookup-definition.model';
import { CustomerApiService } from '@features/partners/customers/services/api/customer-api.service';
import {
  CUSTOMER_TYPES,
  CustomerType,
} from '@features/partners/customers/models/enums/customer-type.enum';
import { documentListAction } from '@shared/models/document-list-action';
import {
  arrayLookupFilter,
  booleanLookupFilter,
  lookupDescription,
  lookupOption,
  pageLookupResult,
  textLookupFilter,
} from '@shared/utils/navigation-lookup';

const CUSTOMER_TYPE_OPTIONS = CUSTOMER_TYPES.map((type) => lookupOption(type.label, type.value));

const CUSTOMER_TYPE_KEYS: Record<CustomerType, string> = {
  [CustomerType.INDIVIDUAL]: 'navigation.options.customerIndividual',
  [CustomerType.BUSINESS]: 'navigation.options.customerBusiness',
  [CustomerType.GOVERNMENT]: 'navigation.options.customerGovernment',
  [CustomerType.NON_PROFIT]: 'navigation.options.customerOther',
};

const ACTIVE_OPTIONS = [lookupOption('Activos', 'true'), lookupOption('Inactivos', 'false')];

const CUSTOMER_COLUMNS: readonly LookupColumn[] = [
  {
    key: 'code',
    label: 'finance.treasury.paymentmethods.code',
    width: '6rem',
    mono: true,
    muted: true,
  },
  { key: 'legalName', label: 'partners.suppliers.legalName', emphasis: true },
  { key: 'rif', label: 'shared.rif', width: '9rem', mono: true, muted: true },
  {
    key: 'type',
    label: 'shared.type',
    width: '8rem',
    translate: true,
    badge: true,
  },
];

export const CUSTOMER_LOOKUP: LookupDefinition = {
  route: '/partners/customers',
  columns: CUSTOMER_COLUMNS,
  load: (injector, query) => {
    const action = documentListAction(query.label);
    return injector
      .get(CustomerApiService)
      .getAll({
        search: query.search || undefined,
        action: action === 'DELETE' ? 'DELETE' : undefined,
        page: query.page,
        size: query.size,
        types: arrayLookupFilter(query.filters['types']),
        paymentType: textLookupFilter(query.filters['paymentType']),
        active: booleanLookupFilter(query.filters['active']),
        orderBy: 'legalName',
        orderDir: 'asc',
      })
      .pipe(
        map((response) =>
          pageLookupResult(response, (item) => ({
            id: item.id,
            label: item.legalName,
            description: lookupDescription(`#${item.code}`, item.rif),
            data: item,
            cells: {
              code: `#${item.code}`,
              legalName: item.legalName,
              rif: item.rif,
              type: CUSTOMER_TYPE_KEYS[item.type] ?? item.type,
            },
            badges: {
              type: { variant: 'label' },
            },
          })),
        ),
      );
  },
  filters: () => [
    {
      key: 'types',
      label: 'navigation.filters.type',
      kind: 'multiselect',
      options: CUSTOMER_TYPE_OPTIONS,
      defaultValue: [],
    },
    {
      key: 'active',
      label: 'navigation.filters.active',
      options: ACTIVE_OPTIONS,
      defaultValue: 'true',
    },
  ],
  recordRoutes: {
    detail: (id: string) => ['/partners/customers', id],
    edit: (id: string) => ['/partners/customers', id, 'edit'],
  },
};
