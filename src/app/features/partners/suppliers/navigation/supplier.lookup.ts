import { map } from 'rxjs';
import { LookupColumn, LookupDefinition } from '@core/layouts/models/lookup-definition.model';
import { SupplierApiService } from '@features/partners/suppliers/services/api/supplier-api.service';
import {
  SUPPLIER_TYPES,
  SupplierType,
} from '@features/partners/suppliers/models/enums/supplier-type.enum';
import { documentListAction } from '@shared/models/document-list-action';
import {
  arrayLookupFilter,
  booleanLookupFilter,
  lookupDescription,
  lookupOption,
  pageLookupResult,
} from '@shared/utils/navigation-lookup';

const SUPPLIER_TYPE_OPTIONS = SUPPLIER_TYPES.map((type) => lookupOption(type.label, type.value));

const SUPPLIER_TYPE_KEYS: Record<SupplierType, string> = {
  [SupplierType.NATURAL]: 'navigation.options.supplierNatural',
  [SupplierType.JURIDICO]: 'navigation.options.supplierLegal',
};

const ACTIVE_OPTIONS = [lookupOption('Activos', 'true'), lookupOption('Inactivos', 'false')];

const SUPPLIER_COLUMNS: readonly LookupColumn[] = [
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

export const SUPPLIER_LOOKUP: LookupDefinition = {
  route: '/partners/suppliers',
  columns: SUPPLIER_COLUMNS,
  load: (injector, query) => {
    const action = documentListAction(query.label);
    return injector
      .get(SupplierApiService)
      .getAll({
        search: query.search || undefined,
        action: action === 'DELETE' ? 'DELETE' : undefined,
        page: query.page,
        size: query.size,
        types: arrayLookupFilter(query.filters['types']),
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
              type: SUPPLIER_TYPE_KEYS[item.type] ?? item.type,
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
      options: SUPPLIER_TYPE_OPTIONS,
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
    detail: (id: string) => ['/partners/suppliers', id],
    edit: (id: string) => ['/partners/suppliers', id, 'edit'],
  },
};
