import {
  ListNavigationDefinition,
  history,
  listAction,
  view,
  pdf,
} from '@core/layouts/config/list-navigation.types';

export const PURCHASE_RETURN_LIST_NAVIGATION: ListNavigationDefinition = {
  route: '/procurement/purchase-returns',
  singular: 'devolución de compra',
  create: true,
  actions: [
    view(),
    pdf(),
    listAction('Cancelar devolución de compra', 'DELETE', 'times'),
    history(),
  ],
};
