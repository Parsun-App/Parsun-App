export enum PurchaseReturnPermission {
  VIEW_LIST = 'PURCHASES_VIEW_LIST',
  VIEW_DETAIL = 'PURCHASES_VIEW_DETAIL',
  CREATE = 'PURCHASES_CREATE',
  DELETE = 'PURCHASES_DELETE',
}

export const PURCHASE_RETURN_PERMISSIONS = [
  {
    code: PurchaseReturnPermission.VIEW_LIST,
    labelKey: 'procurement.purchaseReturns.permissions.viewList',
  },
  {
    code: PurchaseReturnPermission.VIEW_DETAIL,
    labelKey: 'procurement.purchaseReturns.permissions.viewDetail',
  },
  {
    code: PurchaseReturnPermission.CREATE,
    labelKey: 'procurement.purchaseReturns.permissions.create',
  },
  {
    code: PurchaseReturnPermission.DELETE,
    labelKey: 'procurement.purchaseReturns.permissions.delete',
  },
] as const;
