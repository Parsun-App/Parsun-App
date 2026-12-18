export enum ReturnPermission {
  VIEW_LIST = 'SALES_INVOICES_RETURNS_VIEW_LIST',
  DELETE = 'SALES_INVOICES_RETURNS_DELETE',
  CREATE = 'SALES_INVOICES_RETURNS_CREATE',
}

export const RETURN_PERMISSIONS = [
  {
    code: ReturnPermission.VIEW_LIST,
    labelKey: 'platform.auth.permissions.sales_invoices_returns.view_list',
  },
  {
    code: ReturnPermission.CREATE,
    labelKey: 'platform.auth.permissions.sales_invoices_returns.create',
  },
  {
    code: ReturnPermission.DELETE,
    labelKey: 'platform.auth.permissions.sales_invoices_returns.delete',
  },
] as const;
