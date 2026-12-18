import { BusinessModule } from '@features/platform/auth/user/models/enums/business-module.enum';
import {
  ListNavigationDefinition,
  destination,
  history,
  listAction,
  recordActions,
} from '@core/layouts/config/list-navigation.types';

export const WAREHOUSE_LIST_NAVIGATION: ListNavigationDefinition = {
  route: '/inventory/warehouses',
  singular: 'almacén',
  create: true,
  destinations: [
    destination(
      'Ver stock',
      '/inventory/warehouses/stock',
      'STOCK',
      'box',
      BusinessModule.INVENTORY_WAREHOUSES,
    ),
    destination(
      'Historial de movimientos',
      '/inventory/warehouses/movements',
      'MOVEMENT_HISTORY',
      'history',
      BusinessModule.INVENTORY_WAREHOUSES,
    ),
  ],
  actions: [
    listAction(
      'Registrar entrada',
      'RECORD_ENTRY',
      'arrow-circle-down',
      BusinessModule.INVENTORY_WAREHOUSES,
    ),
    listAction(
      'Registrar salida',
      'RECORD_EXIT',
      'arrow-circle-up',
      BusinessModule.INVENTORY_WAREHOUSES,
    ),
    ...recordActions(),
    history(),
  ],
};
