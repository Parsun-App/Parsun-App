import { PurchaseReturnPermission } from '@features/procurement/purchases/permissions';
import {
  ListNavigationDefinition,
  edit,
  listAction,
  pdf,
  remove,
  view,
  history,
} from '@core/layouts/config/list-navigation.types';

export const PURCHASE_LIST_NAVIGATION: ListNavigationDefinition = {
  route: '/procurement/purchases',
  singular: 'compra',
  create: true,
  actions: [
    view(),
    pdf(),
    edit(),
    listAction('Confirmar compra', 'CONFIRM', 'check'),
    {
      label: 'Devolución',
      icon: 'pi pi-undo',
      requiredPermissionCode: PurchaseReturnPermission.CREATE,
    },
    listAction('Cancelar compra', 'CANCEL', 'ban', undefined, ['INVENTORY_WAREHOUSES:RECORD_EXIT']),
    remove(),
    history(),
  ],
};
