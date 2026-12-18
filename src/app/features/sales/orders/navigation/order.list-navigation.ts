import { BusinessModule } from '@features/platform/auth/user/models/enums/business-module.enum';
import {
  ListNavigationDefinition,
  edit,
  listAction,
  pdf,
  remove,
  view,
  history,
} from '@core/layouts/config/list-navigation.types';

export const ORDER_LIST_NAVIGATION: ListNavigationDefinition = {
  route: '/sales/orders',
  singular: 'pedido',
  create: true,
  actions: [
    view(),
    pdf(),
    edit(),
    listAction('Asignar stock', 'UPDATE', 'warehouse', BusinessModule.SALES_ORDERS),
    listAction('Confirmar', 'CONFIRM', 'check', BusinessModule.SALES_ORDERS),
    listAction('Convertir a factura', 'CONVERT_TO_INVOICE', 'file', BusinessModule.SALES_ORDERS),
    listAction('Cancelar', 'CANCEL', 'times', BusinessModule.SALES_ORDERS),
    remove(),
    history(),
  ],
};
