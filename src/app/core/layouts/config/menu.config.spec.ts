import { LIST_NAVIGATION_DEFINITIONS } from '@core/layouts/config/list-navigation.config';
import { describe, expect, it, vi } from 'vitest';
import { BusinessModule } from '@features/platform/auth/user/models/enums/business-module.enum';
import { AuditPermission } from '@features/platform/audit/permissions';
import { MenuItem } from '@core/layouts/models';
import { buildMenuItems, MenuCallbacks } from '@app/core/layouts/config/menu.config';

function createCallbacks(): MenuCallbacks {
  return {
    openListAction: vi.fn(),
    openCustomerEditPicker: vi.fn(),
    openCustomerBalancePicker: vi.fn(),
    openSupplierBalancePicker: vi.fn(),
    openCustomerBalanceMovementsReportModal: vi.fn(),
    openCommercialCatalogModal: vi.fn(),
    openStockModal: vi.fn(),
    openMovementsModal: vi.fn(),
    openOrdersPdfModal: vi.fn(),
    openInvoicesPdfModal: vi.fn(),
    openQuotesPdfModal: vi.fn(),
    openSalesReportModal: vi.fn(),
    openTopProductsReportModal: vi.fn(),
    openAccountsReceivablePdfModal: vi.fn(),
    openAccountsPayablePdfModal: vi.fn(),
    openCashClosingReportModal: vi.fn(),
    openPurchasesPdfModal: vi.fn(),
    openPurchaseInventoryReportModal: vi.fn(),
    openReturnsPdfModal: vi.fn(),
    openPurchaseReturnsPdfModal: vi.fn(),
    openCompanyAuditHistory: vi.fn(),
  };
}

function flatten(items: MenuItem[]): MenuItem[] {
  return items.flatMap((item) => [item, ...flatten(item.children ?? [])]);
}

function depth(items: MenuItem[]): number {
  return items.length ? Math.max(...items.map((item) => 1 + depth(item.children ?? []))) : 0;
}

describe('ERP navigation', () => {
  it('should order business areas by the operational workflow', () => {
    expect(buildMenuItems(createCallbacks()).map((item) => item.label)).toEqual([
      'Ventas',
      'Compras',
      'Productos',
      'Inventario',
      'Finanzas',
      'Contactos',
      'Análisis',
      'Plataforma',
    ]);
  });

  it('should group sales documents, inventory and finance with bounded depth', () => {
    const menu = buildMenuItems(createCallbacks());
    expect(
      menu.find((item) => item.label === 'Ventas')?.children?.map((item) => item.label),
    ).toEqual(['Presupuestos', 'Pedidos', 'Facturas']);
    const invoiceEntry = menu
      .find((item) => item.label === 'Ventas')
      ?.children?.find((item) => item.label === 'Facturas');
    expect(invoiceEntry?.children?.map((item) => item.label)).toEqual(
      expect.arrayContaining([
        'Facturas',
        'Notas de débito',
        'Notas de crédito',
        'Devoluciones',
      ]),
    );
    expect(
      menu.find((item) => item.label === 'Inventario')?.children?.map((item) => item.label),
    ).toEqual(['Depósitos']);
    expect(
      menu.find((item) => item.label === 'Finanzas')?.children?.map((item) => item.label),
    ).toEqual(['Tesorería']);
    expect(depth(menu)).toBeLessThanOrEqual(6);
  });

  it('exposes every invoice document action inside the Facturas folder', () => {
    const callbacks = createCallbacks();
    const menu = buildMenuItems(callbacks);
    const folder = menu
      .find((item) => item.label === 'Ventas')
      ?.children?.find((item) => item.label === 'Facturas');
    flatten(folder?.children ?? [])
      .filter((item) => item.command)
      .forEach((item) => item.command?.());
    const documentRoutes = [
      '/sales/invoices',
      '/sales/credit-notes',
      '/sales/debit-notes',
      '/sales/returns',
    ];
    const folderEntries = flatten(folder?.children ?? []);
    for (const definition of LIST_NAVIGATION_DEFINITIONS.filter((entry) =>
      documentRoutes.includes(entry.route),
    )) {
      expect(
        folderEntries.some((child) => child.routerLink === definition.route),
        definition.route,
      ).toBe(true);
      expect(
        folderEntries.some((child) => child.routerLink === `${definition.route}/new`),
        definition.route,
      ).toBe(true);
      for (const action of definition.actions) {
        expect(callbacks.openListAction).toHaveBeenCalledWith(
          definition.route,
          action.label,
          action.queryParams,
        );
      }
    }
  });

  it('opens a single stock destination directly without an action picker', () => {
    const entries = flatten(buildMenuItems(createCallbacks())).filter(
      (item) => item.label === 'Existencia - Stock',
    );
    expect(entries).toHaveLength(1);
    expect(entries[0].routerLink).toBe('/inventory/warehouses/stock');
    expect(entries[0].command).toBeUndefined();
    const inventory = buildMenuItems(createCallbacks()).find((item) => item.label === 'Inventario');
    expect(
      inventory?.children
        ?.find((item) => item.label === 'Depósitos')
        ?.children?.some((item) => item.label === 'Existencia - Stock'),
    ).toBe(true);
  });

  it('orders every module as list, detail, create, edit, other actions, delete, history and reports', () => {
    const all = flatten(buildMenuItems(createCallbacks()));
    for (const definition of LIST_NAVIGATION_DEFINITIONS) {
      const group = all.find((item) =>
        item.children?.some((child) => child.routerLink === definition.route),
      );
      const entries = group?.children ?? [];
      if (entries[0]?.routerLink !== definition.route) continue;
      const priority = (item: MenuItem) => {
        if (item.label === 'Reportes') return 7;
        if (item.label === 'Historial') return 6;
        if (/^Ver detalle|^Ver detalles|^Ver deuda/.test(item.label)) return 0;
        if (item.routerLink?.endsWith('/new')) return 1;
        if (item.requiredAction === 'UPDATE') return 2;
        if (item.requiredAction === 'DELETE') return 5;
        if (item.requiredAction === 'EXPORT' && !item.label.startsWith('Descargar PDF')) return 5;
        return 4;
      };
      const ranks = entries.slice(1).map(priority);
      expect(ranks).toEqual([...ranks].sort((a, b) => a - b));
    }
  });

  it('should preserve every destination exactly once', () => {
    const routes = flatten(buildMenuItems(createCallbacks())).flatMap((item) =>
      item.routerLink ? [item.routerLink] : [],
    );
    expect(routes.filter((route) => !route.endsWith('/new')).sort()).toEqual(
      [
        '/analytics/dashboard',
        '/partners/customers',
        '/sales/quotes',
        '/sales/orders',
        '/sales/invoices',
        '/sales/credit-notes',
        '/sales/debit-notes',
        '/sales/returns',
        '/procurement/purchase-returns',
        '/catalog/price-types',
        '/partners/suppliers',
        '/procurement/purchases',
        '/catalog/products',
        '/catalog/categories',
        '/inventory/warehouses',
        '/inventory/warehouses/stock',
        '/inventory/warehouses/movements',
        '/finance/treasury/receivables',
        '/finance/treasury/payables',
        '/finance/treasury/payment-methods',
        '/platform/users',
        '/platform/roles',
        '/platform/company',
        '/platform/company/edit',
      ].sort(),
    );
    expect(new Set(routes).size).toBe(routes.length);
  });

  it('exposes the company audit history from the menubar', () => {
    const callbacks = createCallbacks();
    const all = flatten(buildMenuItems(callbacks));
    const company = all.find((item) => item.label === 'Compañía');
    const history = company?.children?.find((item) => item.label === 'Historial');
    expect(history?.requiredPermission).toBe(AuditPermission.VIEW_LIST);
    expect(history?.routerLink).toBeUndefined();
    history?.command?.();
    expect(callbacks.openCompanyAuditHistory).toHaveBeenCalledTimes(1);
  });

  it('groups each module reports inside a final Reportes submenu', () => {
    const menu = buildMenuItems(createCallbacks());
    const all = flatten(menu);
    const reportGroups = all.filter((item) => item.label === 'Reportes');
    expect(reportGroups).toHaveLength(10);
    expect(reportGroups.every((item) => !!item.children?.length)).toBe(true);
    expect(all.some((item) => item.routerLink === '/analytics/reports/inventory')).toBe(false);

    for (const [owner, reports] of [
      ['Presupuestos', ['Reporte de presupuestos']],
      ['Pedidos', ['Reporte de pedidos']],
      [
        'Facturas',
        [
          'Reporte de facturas',
          'Reporte de listados de facturas',
          'Reporte de ventas por cliente',
          'Reporte de productos más vendidos',
        ],
      ],
      ['Compras', ['Reporte de compras']],
      ['Devoluciones', ['Reporte de devoluciones']],
      ['Devoluciones de compra', ['Reporte de devoluciones de compra']],
      [
        'Depósitos',
        [
          'Reporte de inventario',
          'Reporte de movimientos de inventario',
          'Reporte de catálogo comercial',
        ],
      ],
      ['Cuentas por cobrar', ['Reporte de cuentas por cobrar']],
      ['Cuentas por pagar', ['Reporte de cuentas por pagar']],
      ['Clientes', ['Reporte de movimientos de balance']],
    ] as const) {
      const sections = all.filter((item) => item.label === owner && item.children);
      const reportSection = sections
        .map((section) => section.children?.find((item) => item.label === 'Reportes'))
        .find((item) => item !== undefined);
      expect(reportSection?.children?.map((item) => item.label)).toEqual(
        expect.arrayContaining([...reports]),
      );
      expect(reportSection?.children?.every((item) => !!item.command && !item.routerLink)).toBe(
        true,
      );
    }
  });

  it('places the inventory purchase report last inside the Compras report submenu', () => {
    const all = flatten(buildMenuItems(createCallbacks()));
    const compras = all.find(
      (item) =>
        item.label === 'Compras' && item.children?.some((child) => child.label === 'Reportes'),
    );
    const reports = compras?.children?.find((item) => item.label === 'Reportes');
    expect(reports?.children?.map((item) => item.label)).toEqual([
      'Reporte de compras',
      'Reporte de listados de compras',
      'Reporte de inventario de compras',
    ]);
  });

  it('keeps the unit document PDFs inside their module Reportes submenu', () => {
    const all = flatten(buildMenuItems(createCallbacks()));
    for (const [owner, download] of [
      ['Presupuestos', 'Reporte de listados de presupuestos'],
      ['Pedidos', 'Reporte de listados de pedidos'],
      ['Facturas', 'Reporte de listados de facturas'],
      ['Compras', 'Reporte de listados de compras'],
    ] as const) {
      const section = all.find(
        (item) =>
          item.label === owner && item.children?.some((child) => child.label === 'Reportes'),
      );
      const reports = section?.children?.find((item) => item.label === 'Reportes');
      expect(reports?.children?.map((item) => item.label)).toContain(download);
      expect(section?.children?.some((item) => item.label === download)).toBe(false);
    }
  });

  it('should preserve every report action exactly once', () => {
    const callbacks = createCallbacks();
    const {
      openListAction,
      openCustomerEditPicker,
      openCustomerBalancePicker,
      openSupplierBalancePicker,
      openCompanyAuditHistory,
      openInvoicesPdfModal,
      ...reports
    } = callbacks;
    void openInvoicesPdfModal;
    const actions = flatten(buildMenuItems(callbacks)).filter((item) =>
      Object.values(reports).some((callback) => callback === item.command),
    );
    expect(actions).toHaveLength(15);
    actions.forEach((item) => item.command?.());
    Object.values(reports).forEach((callback) => expect(callback).toHaveBeenCalledOnce());
  });
  it('assigns every report action its business owner and exact EXPORT action', () => {
    const reports = flatten(buildMenuItems(createCallbacks())).filter(
      (item) => item.requiredAction === 'EXPORT',
    );
    for (const item of reports) {
      expect(item.requiredModule).toBeDefined();
      expect(item.requiredAction).toBe('EXPORT');
    }
  });
  it('exposes delete actions in the navbar for deletable modules', () => {
    const items = flatten(buildMenuItems(createCallbacks()));
    expect(items.filter((item) => item.requiredAction === 'DELETE')).not.toHaveLength(0);
  });

  it('exposes the quote cancel and receivable payment actions in the navbar', () => {
    const items = flatten(buildMenuItems(createCallbacks()));
    for (const label of [
      'Cancelar presupuesto',
      'Pagar con validación',
      'Editar cuenta por cobrar',
    ]) {
      expect(items.some((item) => item.label === label)).toBe(true);
    }
    expect(items.some((item) => item.label === 'Eliminar cuenta por cobrar')).toBe(false);
    expect(items.some((item) => item.label === 'Pagar directamente')).toBe(false);
  });

  it('keeps exactly one internal delete action for every deletable list definition', () => {
    for (const definition of LIST_NAVIGATION_DEFINITIONS) {
      const deleteActions = definition.actions.filter(
        (action) => action.requiredAction === 'DELETE',
      );
      if (deleteActions.length === 0) continue;
      expect(deleteActions).toHaveLength(1);
      expect(deleteActions[0].label).toMatch(/^(Eliminar|Cancelar)/);
    }
  });

  it('uses the singular noun in delete action labels', () => {
    const items = flatten(buildMenuItems(createCallbacks()));
    expect(items.some((item) => item.label === 'Eliminar presupuesto')).toBe(true);
    expect(items.some((item) => item.label === 'Eliminar pedido')).toBe(true);
    expect(items.some((item) => item.label === 'Eliminar compra')).toBe(true);
  });

  it('declares the warehouse movements history as a global destination action', () => {
    const definition = LIST_NAVIGATION_DEFINITIONS.find(
      (entry) => entry.route === '/inventory/warehouses',
    );
    const movements = definition?.destinations?.find(
      (entry) => entry.label === 'Movimientos de inventario',
    );

    expect(movements?.routerLink).toBe('/inventory/warehouses/movements');
    expect(movements?.requiredModule).toBe(BusinessModule.INVENTORY_WAREHOUSES);
  });

  it('navigates the movements history directly with INVENTORY_WAREHOUSES:READ', () => {
    const item = flatten(buildMenuItems(createCallbacks())).find(
      (entry) => entry.label === 'Movimientos de inventario',
    );

    expect(item?.routerLink).toBe('/inventory/warehouses/movements');
    expect(item?.requiredModule).toBe(BusinessModule.INVENTORY_WAREHOUSES);
    expect(item?.requiredAction).toBe('MOVEMENT_HISTORY');
    expect(item?.command).toBeUndefined();
  });

  it('exposes every list action and create destination', () => {
    const callbacks = createCallbacks();
    const items = flatten(buildMenuItems(callbacks));
    items.filter((item) => item.command).forEach((item) => item.command?.());
    for (const definition of LIST_NAVIGATION_DEFINITIONS) {
      if (definition.create)
        expect(
          items.some(
            (item) =>
              item.routerLink === `${definition.route}/new` && item.requiredAction === 'CREATE',
          ),
        ).toBe(true);
      for (const action of definition.actions) {
        if (definition.route === '/partners/customers' && action.label === 'Editar') {
          expect(callbacks.openCustomerEditPicker).toHaveBeenCalled();
        } else if (definition.route === '/partners/customers' && action.label === 'Ver saldo') {
          expect(callbacks.openCustomerBalancePicker).toHaveBeenCalled();
        } else if (definition.route === '/partners/suppliers' && action.label === 'Ver saldo') {
          expect(callbacks.openSupplierBalancePicker).toHaveBeenCalled();
        } else {
          expect(callbacks.openListAction).toHaveBeenCalledWith(
            definition.route,
            action.label,
            action.queryParams,
          );
        }
      }
    }
  });

  it('moves only the commercial catalog report to inventory and keeps catalog pages in catalog', () => {
    const callbacks = createCallbacks();
    const menu = buildMenuItems(callbacks);
    const catalog = flatten(menu.find((item) => item.label === 'Productos')?.children ?? []);
    const inventory = flatten(menu.find((item) => item.label === 'Inventario')?.children ?? []);
    expect(catalog.some((item) => item.routerLink === '/catalog/products')).toBe(true);
    expect(catalog.some((item) => item.label === 'Reporte de productos')).toBe(false);
    expect(catalog.some((item) => item.command === callbacks.openCommercialCatalogModal)).toBe(
      false,
    );
    expect(
      inventory.find((item) => item.command === callbacks.openCommercialCatalogModal)
        ?.requiredModule,
    ).toBe(BusinessModule.CATALOG_PRODUCTS);
  });
});
