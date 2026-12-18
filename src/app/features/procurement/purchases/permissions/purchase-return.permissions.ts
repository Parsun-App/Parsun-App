export enum PurchaseReturnPermission {
  VIEW_LIST = 'PURCHASES_RETURNS_VIEW_LIST',
  CREATE = 'PURCHASES_RETURNS_CREATE',
  DELETE = 'PURCHASES_RETURNS_DELETE',
}

export const PURCHASE_RETURN_PERMISSIONS = [
  {
    code: PurchaseReturnPermission.VIEW_LIST,
    labelKey: 'platform.auth.permissions.purchases_returns.view_list',
  },
  {
    code: PurchaseReturnPermission.CREATE,
    labelKey: 'platform.auth.permissions.purchases_returns.create',
  },
  {
    code: PurchaseReturnPermission.DELETE,
    labelKey: 'platform.auth.permissions.purchases_returns.delete',
  },
] as const;
