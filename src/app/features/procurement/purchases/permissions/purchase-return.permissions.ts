export enum PurchaseReturnPermission {
  VIEW_LIST = 'PURCHASES_RETURNS_VIEW_LIST',
  VIEW_DETAIL = 'PURCHASES_RETURNS_VIEW_DETAIL',
  DELETE = 'PURCHASES_RETURNS_DELETE',
  CREATE = 'PURCHASES_RETURNS_CREATE',
  DOWNLOAD_PDF = 'PURCHASES_RETURNS_DOWNLOAD_PDF',
  REPORT_PDF = 'PURCHASES_RETURNS_REPORT_PDF',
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
    code: PurchaseReturnPermission.VIEW_DETAIL,
    labelKey: 'platform.auth.permissions.purchases_returns.view_detail',
  },
  {
    code: PurchaseReturnPermission.DELETE,
    labelKey: 'platform.auth.permissions.purchases_returns.delete',
  },
  {
    code: PurchaseReturnPermission.REPORT_PDF,
    labelKey: 'platform.auth.permissions.purchases_returns.report_pdf',
  },
  {
    code: PurchaseReturnPermission.DOWNLOAD_PDF,
    labelKey: 'platform.auth.permissions.purchases_returns.download_pdf',
  },
] as const;
