import { describe, expect, it, vi } from 'vitest';
import { MenuItem } from '@core/layouts/models';
import { buildMenuItems, MenuCallbacks } from '@core/layouts/config/menu.config';
import { MENU_AREA_ORDER } from '@core/layouts/config/menu-order.config';
import { moduleForUrl } from '@features/platform/auth/authorization/models/permission-context';
import { BusinessModule } from '@features/platform/auth/user/models/enums/business-module.enum';
import { LIST_NAVIGATION_DEFINITIONS } from '@core/layouts/config/list-navigation.config';
import { legacyPermission } from '@features/platform/auth/authorization/models/legacy-permission';
import { PERMISSION_CATALOG } from '@features/platform/auth/permissions/permission-catalog';
import { AppPermission } from '@features/platform/auth/permissions/app-permission';

const CONTRACT_AREAS = [
  'Ventas',
  'Compras',
  'Productos',
  'Inventario',
  'Finanzas',
  'Contactos',
  'Análisis',
  'Plataforma',
];

const REPORT_ACTIONS: ReadonlyArray<readonly [label: string, action: string]> = [
  ['Reporte de presupuestos', 'REPORT_QUOTES'],
  ['Reporte de pedidos', 'REPORT_ORDERS'],
  ['Reporte de compras', 'REPORT_PURCHASES'],
  ['Reporte de catálogo comercial', 'REPORT_COMMERCIAL_CATALOG'],
  ['Reporte de inventario', 'REPORT_STOCK'],
  ['Reporte de movimientos de inventario', 'REPORT_MOVEMENTS'],
  ['Reporte de ventas por cliente', 'REPORT_SALES'],
  ['Reporte de productos más vendidos', 'REPORT_TOP_PRODUCTS'],
  ['Reporte de cuentas por cobrar', 'REPORT_RECEIVABLES'],
  ['Reporte de cuentas por pagar', 'REPORT_PAYABLES'],
  ['Reporte de cierre de caja', 'REPORT_CASH_CLOSING'],
  ['Reporte de movimientos de balance', 'REPORT_BALANCE'],
];

function callbacks(): MenuCallbacks {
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
    openCompanyAuditHistory: vi.fn(),
  };
}

function flatten(items: MenuItem[]): MenuItem[] {
  return items.flatMap((item) => [item, ...flatten(item.children ?? [])]);
}

describe('navbar contract', () => {
  const menu = buildMenuItems(callbacks());
  const all = flatten(menu);

  it('keeps top-level areas in navbar order', () => {
    expect(menu.map((item) => item.label)).toEqual(CONTRACT_AREAS);
    expect(MENU_AREA_ORDER.map((area) => area.area)).toEqual(CONTRACT_AREAS);
  });

  it('covers every business module exactly once in the editor order', () => {
    const invoiceChildModules = [
      BusinessModule.SALES_INVOICES_RETURNS,
      BusinessModule.SALES_INVOICES_CREDIT_NOTES,
      BusinessModule.SALES_INVOICES_DEBIT_NOTES,
    ];
    const modules = MENU_AREA_ORDER.flatMap((area) => area.modules);
    expect(new Set(modules).size).toBe(modules.length);
    expect([...modules].sort()).toEqual(
      Object.values(BusinessModule)
        .filter(
          (module) =>
            !invoiceChildModules.includes(module) && module !== BusinessModule.DEPARTMENTS,
        )
        .sort(),
    );
  });

  it('assigns a module to every navigable menu leaf', () => {
    const leaves = all.filter((item) => !item.children);
    for (const leaf of leaves) {
      if (leaf.requiredPermission || leaf.requiredAnyPermissionCodes?.length) continue;
      expect(leaf.requiredModule, leaf.label).toBeDefined();
    }
  });

  it.each(REPORT_ACTIONS)('maps %s to %s', (label, action) => {
    const matches = all.filter((item) => item.label === label);
    expect(matches.length).toBeGreaterThan(0);
    for (const item of matches) expect(item.requiredAction).toBe(action);
  });

  it('never gates reports on DOCUMENT_ADMIN', () => {
    for (const item of all) {
      expect(item.requiredPermissions ?? []).not.toContain('DOCUMENT_ADMIN:READ');
    }
  });

  it('keeps every menubar action permission in the editor catalog', () => {
    const catalogCodes = new Set(
      PERMISSION_CATALOG.flatMap((area) =>
        area.sections.flatMap((section) =>
          section.modules.flatMap((module) =>
            module.permissions.map((permission) => permission.code),
          ),
        ),
      ),
    );
    const leaves = all.filter((item) => !item.children);
    for (const leaf of leaves) {
      const code =
        leaf.requiredPermission ??
        (leaf.requiredModule
          ? legacyPermission(leaf.requiredModule, leaf.requiredAction ?? 'READ')
          : undefined);
      if (!code) continue;
      expect(catalogCodes.has(code), `${leaf.label} -> ${code}`).toBe(true);
    }
  });

  it('orders catalog permissions like their menubar actions', () => {
    const catalogModules = PERMISSION_CATALOG.flatMap((area) =>
      area.sections.flatMap((section) => section.modules),
    );
    for (const definition of LIST_NAVIGATION_DEFINITIONS) {
      const module = moduleForUrl(definition.route);
      const rootCode = module ? legacyPermission(module, 'READ') : undefined;
      const catalogModule = catalogModules.find((entry) =>
        entry.permissions.some((permission) => permission.code === rootCode),
      );
      if (!catalogModule) continue;
      const group = all.find((item) =>
        item.children?.some((child) => child.routerLink === definition.route),
      );
      if (!group) continue;

      const catalogCodes = new Set(catalogModule.permissions.map((permission) => permission.code));
      const menuCodes = flatten(group.children ?? [])
        .filter((item) => !item.children && !item.requiredAnyPermissionCodes?.length)
        .map(
          (item) =>
            item.requiredPermission ??
            (item.requiredModule
              ? legacyPermission(item.requiredModule, item.requiredAction ?? 'READ')
              : undefined),
        )
        .filter((code): code is AppPermission => !!code && catalogCodes.has(code));
      const expected = [...new Set(menuCodes)];
      const actual = catalogModule.permissions
        .map((permission) => permission.code)
        .filter((code) => expected.includes(code));

      expect(actual, definition.route).toEqual(expected);
    }
  });

  it('resolves list routes to their business module', () => {
    const routes: ReadonlyArray<readonly [string, BusinessModule]> = [
      ['/sales/quotes', BusinessModule.SALES_QUOTES],
      ['/sales/orders', BusinessModule.SALES_ORDERS],
      ['/procurement/purchases', BusinessModule.PURCHASES],
      ['/catalog/products', BusinessModule.CATALOG_PRODUCTS],
      ['/catalog/categories', BusinessModule.CATALOG_CATEGORIES],
      ['/catalog/price-types', BusinessModule.CATALOG_PRICES],
      ['/inventory/warehouses', BusinessModule.INVENTORY_WAREHOUSES],
      ['/sales/invoices', BusinessModule.SALES_INVOICES_INVOICES],
      ['/finance/treasury/receivables', BusinessModule.FINANCE_RECEIVABLES],
      ['/finance/treasury/payables', BusinessModule.FINANCE_PAYABLES],
      ['/finance/treasury/payment-methods', BusinessModule.FINANCE_PAYMENT_METHODS],
      ['/partners/customers', BusinessModule.CONTACTS_CUSTOMERS],
      ['/partners/suppliers', BusinessModule.CONTACTS_SUPPLIERS],
      ['/platform/users', BusinessModule.USERS],
      ['/platform/roles', BusinessModule.ROLES],
      ['/analytics/dashboard', BusinessModule.DASHBOARD],
    ];
    for (const [route, module] of routes) {
      expect(moduleForUrl(route)).toBe(module);
    }
  });
});
