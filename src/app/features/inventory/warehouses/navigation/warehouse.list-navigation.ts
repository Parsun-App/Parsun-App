import { BusinessModule } from '@features/platform/auth/user/models/enums/business-module.enum';
import {
  ListNavigationDefinition,
  destination,
  history,
  listAction,
  recordActions,
} from '@core/layouts/config/list-navigation.types';
import { WarehousePermission } from '@features/inventory/warehouses/permissions';

export const WAREHOUSE_LIST_NAVIGATION: ListNavigationDefinition = {
  route: '/inventory/warehouses',
  singular: 'depósito',
  create: true,
  destinations: [
    destination(
      'Existencia - Stock',
      '/inventory/warehouses/stock',
      'STOCK',
      'box',
      BusinessModule.INVENTORY_WAREHOUSES,
    ),
    destination(
      'Movimientos de inventario',
      '/inventory/warehouses/movements',
      'MOVEMENT_HISTORY',
      'history',
      BusinessModule.INVENTORY_WAREHOUSES,
    ),
  ],
  actions: [
    listAction(
      'Cargo de inventario',
      'RECORD_ENTRY',
      'arrow-circle-down',
      BusinessModule.INVENTORY_WAREHOUSES,
    ),
    listAction(
      'Descargo de inventario',
      'RECORD_EXIT',
      'arrow-circle-up',
      BusinessModule.INVENTORY_WAREHOUSES,
    ),
    {
      label: 'Ajustes de inventario',
      requiredPermissionCode: WarehousePermission.RECORD_ADJUSTMENT,
      icon: 'pi pi-sliders-h',
      module: BusinessModule.INVENTORY_WAREHOUSES,
    },
    {
      label: 'Traslados de inventario',
      requiredPermissionCode: WarehousePermission.RECORD_TRANSFER,
      icon: 'pi pi-arrow-right-arrow-left',
      module: BusinessModule.INVENTORY_WAREHOUSES,
    },
    ...recordActions(),
    history(),
  ],
};
