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

export const QUOTE_LIST_NAVIGATION: ListNavigationDefinition = {
  route: '/sales/quotes',
  singular: 'presupuesto',
  create: true,
  actions: [
    view(),
    pdf(),
    edit(),
    listAction('Asignar stock', 'UPDATE', 'warehouse', BusinessModule.SALES_QUOTES),
    listAction(
      'Convertir a pedido',
      'CONVERT_TO_ORDER',
      'shopping-cart',
      BusinessModule.SALES_QUOTES,
    ),
    listAction('Convertir a factura', 'CONVERT_TO_INVOICE', 'file', BusinessModule.SALES_QUOTES),
    listAction('Cancelar', 'CANCEL', 'times'),
    remove(),
    history(),
  ],
};
