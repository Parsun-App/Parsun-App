import { map } from 'rxjs';
import {
  LookupColumn,
  LookupDefinition,
  LookupFilterSources,
} from '@core/layouts/models/lookup-definition.model';
import { UserApiService } from '@features/platform/auth/user/services/api/user-api.service';
import { AccessManagementService } from '@features/platform/auth/authorization/services/access-management.service';
import { documentListAction } from '@shared/models/document-list-action';
import {
  arrayLookupFilter,
  booleanLookupFilter,
  lookupOption,
  pageLookupResult,
} from '@shared/utils/navigation-lookup';

const ACTIVE_OPTIONS = [lookupOption('Activos', 'true'), lookupOption('Inactivos', 'false')];

const USER_COLUMNS: readonly LookupColumn[] = [
  { key: 'userName', label: 'finance.treasury.paymentmethods.name', emphasis: true },
  { key: 'email', label: 'platform.auth.user.email' },
  { key: 'role', label: 'platform.auth.user.role', width: '9rem' },
  {
    key: 'active',
    label: 'finance.billing.invoices.status',
    width: '7rem',
    badge: true,
  },
];

export const USER_LOOKUP: LookupDefinition = {
  route: '/platform/users',
  columns: USER_COLUMNS,
  load: (injector, query) => {
    const action = documentListAction(query.label);
    return injector
      .get(UserApiService)
      .getAll({
        search: query.search || undefined,
        action: action === 'DELETE' ? 'DELETE' : undefined,
        page: query.page,
        size: query.size,
        roleIds: arrayLookupFilter(query.filters['roleIds']),
        active: booleanLookupFilter(query.filters['active']),
        orderBy: 'userName',
        orderDir: 'asc',
      })
      .pipe(
        map((response) =>
          pageLookupResult(response, (item) => ({
            id: item.id,
            label: item.userName,
            description: item.email,
            cells: {
              userName: item.userName,
              email: item.email,
              role: item.role ?? '',
              active: item.active ? 'Activo' : 'Inactivo',
            },
            badges: {
              active: { variant: item.active ? 'default' : 'secondary' },
            },
          })),
        ),
      );
  },
  filters: (sources: LookupFilterSources) => [
    {
      key: 'active',
      label: 'finance.billing.invoices.status',
      options: ACTIVE_OPTIONS,
      defaultValue: 'true',
    },
    {
      key: 'roleIds',
      label: 'navigation.filters.role',
      kind: 'multiselect',
      options: sources.roles,
      defaultValue: [],
      lookup: { route: '/platform/roles', title: 'platform.auth.user.role' },
    },
  ],
  loadFilterSources: (injector, sources) => {
    injector
      .get(AccessManagementService)
      .roleOptions()
      .subscribe({
        next: (roles) => {
          sources.roles = roles.map((role) => ({ label: role.name, value: role.id }));
        },
        error: () => undefined,
      });
  },
  recordRoutes: {
    detail: (id: string) => ['/platform/users', id],
    edit: (id: string) => ['/platform/users', id, 'edit'],
  },
};
