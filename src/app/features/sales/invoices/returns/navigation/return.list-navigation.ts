import {
  ListNavigationDefinition,
  history,
  listAction,
  view,
  pdf,
} from '@core/layouts/config/list-navigation.types';

export const RETURN_LIST_NAVIGATION: ListNavigationDefinition = {
  route: '/sales/returns',
  singular: 'devolución',
  create: true,
  actions: [
    view(),
    pdf(),
    listAction('Cancelar devolución', 'DELETE', 'times'),
    history(),
  ],
};
