import {
  ListNavigationDefinition,
  recordActions,
  history,
} from '@core/layouts/config/list-navigation.types';

export const CATEGORY_LIST_NAVIGATION: ListNavigationDefinition = {
  route: '/catalog/categories',
  singular: 'departamento',
  create: true,
  actions: [...recordActions(), history()],
};
