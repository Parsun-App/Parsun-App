import { AppPermission } from '@features/platform/auth/permissions/app-permission';
import { CatalogModule } from '@features/platform/auth/permissions/permission-catalog.types';

export type PermissionGrant = (code: AppPermission) => boolean;

const alwaysGrant: PermissionGrant = () => true;

const REQUIRED_GRANTS = new Map<AppPermission, readonly AppPermission[]>();

export function requiredGrantPermissions(code: AppPermission): readonly AppPermission[] {
  return REQUIRED_GRANTS.get(code) ?? [];
}

export function isRootPermission(code: AppPermission): boolean {
  return code.endsWith('_VIEW_LIST') || code.endsWith('_VIEW') || code === 'COMPANY_VIEW';
}

export function rootPermission(module: CatalogModule): AppPermission | undefined {
  return module.permissions.find((permission) => isRootPermission(permission.code))?.code;
}

function modulePrefix(code: AppPermission): string | undefined {
  if (code.endsWith('_VIEW_LIST')) return code.slice(0, -'_VIEW_LIST'.length);
  if (code.endsWith('_VIEW')) return code.slice(0, -'_VIEW'.length);
  return undefined;
}

export function rootForPermission(
  modules: readonly CatalogModule[],
  code: AppPermission,
): AppPermission | undefined {
  if (isRootPermission(code)) return code;
  for (const module of modules) {
    for (const permission of module.permissions) {
      if (!isRootPermission(permission.code)) continue;
      const prefix = modulePrefix(permission.code);
      if (prefix && code.startsWith(`${prefix}_`)) return permission.code;
    }
  }
  return undefined;
}

export function findPermissionModule(
  modules: readonly CatalogModule[],
  code: AppPermission,
): CatalogModule | undefined {
  return modules.find((module) =>
    module.permissions.some((permission) => permission.code === code),
  );
}

export function togglePermission(
  modules: readonly CatalogModule[],
  selected: readonly AppPermission[],
  code: AppPermission,
  checked: boolean,
  canGrant: PermissionGrant = alwaysGrant,
): AppPermission[] {
  const module = findPermissionModule(modules, code);
  if (!module) return [...selected];

  const root = rootForPermission(modules, code) ?? rootPermission(module);
  const next = new Set(selected);

  if (!checked) {
    next.delete(code);
    if (code === root) {
      for (const current of modules) {
        for (const permission of current.permissions) {
          if (rootForPermission(modules, permission.code) === root) next.delete(permission.code);
        }
      }
    }
    return [...next];
  }

  if (root && !canGrant(root)) return [...selected];
  if (requiredGrantPermissions(code).some((permission) => !canGrant(permission)))
    return [...selected];

  if (root) next.add(root);
  for (const permission of requiredGrantPermissions(code)) next.add(permission);
  next.add(code);
  return [...next];
}

export function normalizePermissionSelection(
  modules: readonly CatalogModule[],
  selected: readonly AppPermission[],
  canGrant: PermissionGrant = alwaysGrant,
): AppPermission[] {
  const next = new Set(selected);
  for (const code of [...next]) {
    const root = rootForPermission(modules, code);
    if (root && canGrant(root)) next.add(root);
  }
  for (const code of [...next]) {
    for (const required of requiredGrantPermissions(code)) {
      if (canGrant(required)) next.add(required);
    }
  }
  return [...next];
}

export function replaceModulePermissions(
  selected: readonly AppPermission[],
  module: CatalogModule,
  codes: readonly AppPermission[],
): AppPermission[] {
  const moduleCodes = new Set(module.permissions.map((permission) => permission.code));
  const next = new Set(selected.filter((code) => !moduleCodes.has(code)));
  for (const code of codes) next.add(code);
  return [...next];
}
