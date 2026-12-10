import { map } from 'rxjs';
import {
  LookupColumn,
  LookupDefinition,
  LookupFilterSources,
} from '@core/layouts/models/lookup-definition.model';
import { SupplierApiService } from '@features/partners/suppliers/services/api/supplier-api.service';
import {
  SUPPLIER_TYPES,
  SupplierType,
} from '@features/partners/suppliers/models/enums/supplier-type.enum';
import {
  getMunicipalitiesForState,
  VENEZUELA_STATE_NAMES,
} from '@features/partners/customers/data/venezuela-geo.data';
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

const STATE_OPTIONS = VENEZUELA_STATE_NAMES.map((state) => lookupOption(state, state));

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
  { key: 'type', label: 'shared.type', width: '8rem', translate: true },
];

const selectedStates = (sources: LookupFilterSources): string[] => {
  const value = sources.values['states'];
  return Array.isArray(value) ? value : [];
};

const municipalityOptions = (sources: LookupFilterSources) => {
  const states = selectedStates(sources);
  if (states.length === 0) return [];
  const municipalities = new Set(states.flatMap((state) => getMunicipalitiesForState(state)));
  return [...municipalities].map((municipality) => lookupOption(municipality, municipality));
};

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
        states: arrayLookupFilter(query.filters['states']),
        municipalities: arrayLookupFilter(query.filters['municipalities']),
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
          })),
        ),
      );
  },
  filters: (sources: LookupFilterSources) => [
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
    {
      key: 'states',
      label: 'navigation.filters.state',
      kind: 'multiselect',
      options: STATE_OPTIONS,
      defaultValue: [],
      resetKeys: ['municipalities'],
    },
    {
      key: 'municipalities',
      label: 'navigation.filters.municipality',
      kind: 'multiselect',
      options: municipalityOptions(sources),
      defaultValue: [],
    },
  ],
  recordRoutes: {
    detail: (id: string) => ['/partners/suppliers', id],
    edit: (id: string) => ['/partners/suppliers', id, 'edit'],
  },
};
