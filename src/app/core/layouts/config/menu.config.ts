import { addListNavigationActions } from '@core/layouts/config/list-navigation.config';
import { MenuItem } from '@core/layouts/models';
import { BusinessModule } from '@features/platform/auth/user/models/enums/business-module.enum';
import { CompanyPermission } from '@features/platform/company/permissions';
import { AuditPermission } from '@features/platform/audit/permissions';

export interface MenuCallbacks {
  openListAction: (route: string, action: string, queryParams?: Record<string, string>) => void;
  openCompanyAuditHistory: () => void;
  openCustomerEditPicker: () => void;
  openCustomerBalancePicker: () => void;
  openSupplierBalancePicker: () => void;
  openCustomerBalanceMovementsReportModal: () => void;
  openCommercialCatalogModal: () => void;
  openStockModal: () => void;
  openMovementsModal: () => void;
  openOrdersPdfModal: () => void;
  openInvoicesPdfModal: () => void;
  openQuotesPdfModal: () => void;
  openSalesReportModal: () => void;
  openTopProductsReportModal: () => void;
  openAccountsReceivablePdfModal: () => void;
  openAccountsPayablePdfModal: () => void;
  openCashClosingReportModal: () => void;
  openPurchasesPdfModal: () => void;
  openPurchaseInventoryReportModal: () => void;
  openReturnsPdfModal: () => void;
  openPurchaseReturnsPdfModal: () => void;
}

const INVOICE_FOLDER_ROUTES = [
  '/sales/invoices',
  '/sales/credit-notes',
  '/sales/debit-notes',
  '/sales/returns',
];

function menuRoute(item: MenuItem): string | undefined {
  return item.routerLink ?? item.children?.find((child) => child.routerLink)?.routerLink;
}

function groupInvoiceDocuments(items: MenuItem[]): MenuItem[] {
  return items.map((item) => {
    if (item.label !== 'Ventas' || !item.children) return item;
    const documents = INVOICE_FOLDER_ROUTES.map((route) =>
      item.children!.find((child) => menuRoute(child) === route),
    ).filter((child): child is MenuItem => child !== undefined);
    if (!documents.length) return item;
    const invoicesIndex = item.children.findIndex(
      (child) => menuRoute(child) === '/sales/invoices',
    );
    const remaining = item.children.filter((child) => !documents.includes(child));
    const folder: MenuItem = {
      label: 'Facturas',
      icon: 'pi pi-file',
      allowedRoles: documents[0].allowedRoles,
      children: documents.map((document) => ({ ...document })),
    };
    remaining.splice(Math.min(Math.max(invoicesIndex, 0), remaining.length), 0, folder);
    return { ...item, children: remaining };
  });
}

export function buildMenuItems(callbacks: MenuCallbacks): MenuItem[] {
  const businessRoles: NonNullable<MenuItem['allowedRoles']> = ['SUPER_ADMIN', 'ADMIN', 'OPERATOR'];
  const page = (
    label: string,
    icon: string,
    routerLink: string,
    requiredModule: BusinessModule,
  ): MenuItem => ({
    label,
    icon,
    routerLink,
    allowedRoles: businessRoles,
    requiredModule,
  });
  const group = (label: string, icon: string, children: MenuItem[]): MenuItem => ({
    label,
    icon,
    children,
    allowedRoles: businessRoles,
  });
  const report = (
    label: string,
    icon: string,
    command: () => void,
    requiredModule: BusinessModule,
  ): MenuItem => ({
    label,
    icon,
    command,
    requiredAction:
      (
        {
          'Reporte de presupuestos': 'REPORT_QUOTES',
          'Reporte de pedidos': 'REPORT_ORDERS',
          'Reporte de compras': 'REPORT_PURCHASES',
          'Reporte de inventario de compras': 'REPORT_PURCHASES',
          'Reporte de catálogo comercial': 'REPORT_COMMERCIAL_CATALOG',
          'Reporte de inventario': 'REPORT_STOCK',
          'Reporte de movimientos de inventario': 'REPORT_MOVEMENTS',
          'Reporte de facturas': 'REPORT_INVOICES',
          'Reporte de ventas por cliente': 'REPORT_SALES',
          'Reporte de productos más vendidos': 'REPORT_TOP_PRODUCTS',
          'Reporte de cuentas por cobrar': 'REPORT_RECEIVABLES',
          'Reporte de cuentas por pagar': 'REPORT_PAYABLES',
          'Reporte de cierre de caja': 'REPORT_CASH_CLOSING',
          'Reporte de movimientos de balance': 'REPORT_BALANCE',
          'Reporte de devoluciones': 'REPORT_RETURNS',
          'Reporte de devoluciones de compra': 'REPORT_RETURNS',
        } as Record<
          string,
          import('@features/platform/auth/authorization/models/access.model').PermissionAction
        >
      )[label] ?? 'EXPORT',
    requiredModule,
    allowedRoles: businessRoles,
  });
  const withReports = (item: MenuItem, ...reports: MenuItem[]): MenuItem => ({
    ...item,
    children: reports.length ? [group('Reportes', 'pi pi-chart-bar', reports)] : [],
  });

  return placeInventoryPurchaseReportLast(
    groupInvoiceDocuments(
      addListNavigationActions(
        [
          group('Ventas', 'pi pi-shopping-bag', [
            withReports(
              page('Presupuestos', 'pi pi-file-edit', '/sales/quotes', BusinessModule.SALES_QUOTES),
              report(
                'Reporte de presupuestos',
                'pi pi-file-pdf',
                callbacks.openQuotesPdfModal,
                BusinessModule.SALES_QUOTES,
              ),
            ),
            withReports(
              page('Pedidos', 'pi pi-shopping-cart', '/sales/orders', BusinessModule.SALES_ORDERS),
              report(
                'Reporte de pedidos',
                'pi pi-file-pdf',
                callbacks.openOrdersPdfModal,
                BusinessModule.SALES_ORDERS,
              ),
            ),
            withReports(
              page(
                'Facturas',
                'pi pi-file',
                '/sales/invoices',
                BusinessModule.SALES_INVOICES_INVOICES,
              ),
              report(
                'Reporte de facturas',
                'pi pi-file-pdf',
                callbacks.openInvoicesPdfModal,
                BusinessModule.SALES_INVOICES_INVOICES,
              ),
              report(
                'Reporte de ventas por cliente',
                'pi pi-chart-bar',
                callbacks.openSalesReportModal,
                BusinessModule.SALES_INVOICES_INVOICES,
              ),
              report(
                'Reporte de productos más vendidos',
                'pi pi-star',
                callbacks.openTopProductsReportModal,
                BusinessModule.SALES_INVOICES_INVOICES,
              ),
            ),
            page(
              'Notas de débito',
              'pi pi-minus-circle',
              '/sales/debit-notes',
              BusinessModule.SALES_INVOICES_DEBIT_NOTES,
            ),
            page(
              'Notas de crédito',
              'pi pi-file-plus',
              '/sales/credit-notes',
              BusinessModule.SALES_INVOICES_CREDIT_NOTES,
            ),
            withReports(
              page(
                'Devoluciones',
                'pi pi-undo',
                '/sales/returns',
                BusinessModule.SALES_INVOICES_RETURNS,
              ),
              report(
                'Reporte de devoluciones',
                'pi pi-file-pdf',
                callbacks.openReturnsPdfModal,
                BusinessModule.SALES_INVOICES_RETURNS,
              ),
            ),
          ]),
          group('Compras', 'pi pi-shopping-cart', [
            withReports(
              page(
                'Compras',
                'pi pi-shopping-cart',
                '/procurement/purchases',
                BusinessModule.PURCHASES,
              ),
              report(
                'Reporte de compras',
                'pi pi-file-pdf',
                callbacks.openPurchasesPdfModal,
                BusinessModule.PURCHASES,
              ),
              report(
                'Reporte de inventario de compras',
                'pi pi-chart-bar',
                callbacks.openPurchaseInventoryReportModal,
                BusinessModule.PURCHASES,
              ),
            ),
            withReports(
              page(
                'Devoluciones de compra',
                'pi pi-undo',
                '/procurement/purchase-returns',
                BusinessModule.PURCHASES_RETURNS,
              ),
              report(
                'Reporte de devoluciones de compra',
                'pi pi-file-pdf',
                callbacks.openPurchaseReturnsPdfModal,
                BusinessModule.PURCHASES_RETURNS,
              ),
            ),
          ]),
          group('Productos', 'pi pi-list', [
            page('Productos', 'pi pi-box', '/catalog/products', BusinessModule.CATALOG_PRODUCTS),
            page(
              'Departamentos',
              'pi pi-tags',
              '/catalog/categories',
              BusinessModule.CATALOG_CATEGORIES,
            ),
            page(
              'Tipos de precios',
              'pi pi-tag',
              '/catalog/price-types',
              BusinessModule.CATALOG_PRICES,
            ),
          ]),
          group('Inventario', 'pi pi-database', [
            withReports(
              page(
                'Depósitos',
                'pi pi-warehouse',
                '/inventory/warehouses',
                BusinessModule.INVENTORY_WAREHOUSES,
              ),
              report(
                'Reporte de inventario',
                'pi pi-chart-bar',
                callbacks.openStockModal,
                BusinessModule.INVENTORY_WAREHOUSES,
              ),
              report(
                'Reporte de movimientos de inventario',
                'pi pi-arrow-right-arrow-left',
                callbacks.openMovementsModal,
                BusinessModule.INVENTORY_WAREHOUSES,
              ),
              report(
                'Reporte de catálogo comercial',
                'pi pi-book',
                callbacks.openCommercialCatalogModal,
                BusinessModule.CATALOG_PRODUCTS,
              ),
            ),
          ]),
          group('Finanzas', 'pi pi-dollar', [
            group('Tesorería', 'pi pi-wallet', [
              withReports(
                page(
                  'Cuentas por cobrar',
                  'pi pi-money-bill',
                  '/finance/treasury/receivables',
                  BusinessModule.FINANCE_RECEIVABLES,
                ),
                report(
                  'Reporte de cuentas por cobrar',
                  'pi pi-file-pdf',
                  callbacks.openAccountsReceivablePdfModal,
                  BusinessModule.FINANCE_RECEIVABLES,
                ),
              ),
              withReports(
                page(
                  'Cuentas por pagar',
                  'pi pi-wallet',
                  '/finance/treasury/payables',
                  BusinessModule.FINANCE_PAYABLES,
                ),
                report(
                  'Reporte de cuentas por pagar',
                  'pi pi-file-pdf',
                  callbacks.openAccountsPayablePdfModal,
                  BusinessModule.FINANCE_PAYABLES,
                ),
              ),
              page(
                'Métodos de pago',
                'pi pi-credit-card',
                '/finance/treasury/payment-methods',
                BusinessModule.FINANCE_PAYMENT_METHODS,
              ),
              report(
                'Reporte de cierre de caja',
                'pi pi-calculator',
                callbacks.openCashClosingReportModal,
                BusinessModule.FINANCE_CASH_CLOSING,
              ),
            ]),
          ]),
          group('Contactos', 'pi pi-users', [
            withReports(
              page(
                'Clientes',
                'pi pi-id-card',
                '/partners/customers',
                BusinessModule.CONTACTS_CUSTOMERS,
              ),
              report(
                'Reporte de movimientos de balance',
                'pi pi-file-pdf',
                callbacks.openCustomerBalanceMovementsReportModal,
                BusinessModule.CONTACTS_CUSTOMERS,
              ),
            ),
            page(
              'Proveedores',
              'pi pi-truck',
              '/partners/suppliers',
              BusinessModule.CONTACTS_SUPPLIERS,
            ),
          ]),
          group('Análisis', 'pi pi-chart-line', [
            page('Dashboard', 'pi pi-chart-line', '/analytics/dashboard', BusinessModule.DASHBOARD),
          ]),
          group('Plataforma', 'pi pi-cog', [
            page('Usuarios', 'pi pi-user', '/platform/users', BusinessModule.USERS),
            page('Roles', 'pi pi-shield', '/platform/roles', BusinessModule.ROLES),
            group('Compañía', 'pi pi-building', [
              {
                label: 'Ver compañía',
                icon: 'pi pi-eye',
                routerLink: '/platform/company',
                allowedRoles: businessRoles,
                requiredPermission: CompanyPermission.VIEW,
              },
              {
                label: 'Editar compañía',
                icon: 'pi pi-pencil',
                routerLink: '/platform/company/edit',
                allowedRoles: businessRoles,
                requiredPermission: CompanyPermission.EDIT,
              },
              {
                label: 'Historial',
                icon: 'pi pi-history',
                command: callbacks.openCompanyAuditHistory,
                allowedRoles: businessRoles,
                requiredPermission: AuditPermission.VIEW_LIST,
              },
            ]),
          ]),
        ],
        callbacks,
      ),
    ),
  );
}

function placeInventoryPurchaseReportLast(items: MenuItem[]): MenuItem[] {
  return items.map((item) => {
    if (!item.children) return item;
    const children = placeInventoryPurchaseReportLast(item.children);
    const inventoryIndex = children.findIndex(
      (child) => child.label === 'Reporte de inventario de compras',
    );
    if (inventoryIndex < 0 || inventoryIndex === children.length - 1) {
      return { ...item, children };
    }
    const inventoryReport = children[inventoryIndex];
    return {
      ...item,
      children: [...children.filter((_, index) => index !== inventoryIndex), inventoryReport],
    };
  });
}
