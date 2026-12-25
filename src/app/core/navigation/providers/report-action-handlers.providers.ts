import { Provider } from '@angular/core';
import { REPORT_ACTION_HANDLERS } from '@shared/services/report-action-handlers.token';

export const REPORT_ACTION_HANDLER_PROVIDERS: Provider[] = [
  {
    provide: REPORT_ACTION_HANDLERS,
    multi: true,
    useValue: {
      key: 'commercialCatalog',
      inputs: { reportKey: 'commercialCatalog' },
      load: () =>
        import('@features/catalog/products/reporting/components/catalog-report-action/catalog-report-action.component').then(
          (module) => module.CatalogReportActionComponent,
        ),
    },
  },
  {
    provide: REPORT_ACTION_HANDLERS,
    multi: true,
    useValue: {
      key: 'stock',
      inputs: { reportKey: 'stock' },
      load: () =>
        import('@features/inventory/warehouses/reporting/components/warehouse-report-action/warehouse-report-action.component').then(
          (module) => module.WarehouseReportActionComponent,
        ),
    },
  },
  {
    provide: REPORT_ACTION_HANDLERS,
    multi: true,
    useValue: {
      key: 'movements',
      inputs: { reportKey: 'movements' },
      load: () =>
        import('@features/inventory/warehouses/reporting/components/warehouse-report-action/warehouse-report-action.component').then(
          (module) => module.WarehouseReportActionComponent,
        ),
    },
  },
  {
    provide: REPORT_ACTION_HANDLERS,
    multi: true,
    useValue: {
      key: 'orders',
      load: () =>
        import('@features/sales/orders/reporting/components/order-report-action/order-report-action.component').then(
          (module) => module.OrderReportActionComponent,
        ),
    },
  },
  {
    provide: REPORT_ACTION_HANDLERS,
    multi: true,
    useValue: {
      key: 'quotes',
      load: () =>
        import('@features/sales/quotes/reporting/components/quote-report-action/quote-report-action.component').then(
          (module) => module.QuoteReportActionComponent,
        ),
    },
  },
  {
    provide: REPORT_ACTION_HANDLERS,
    multi: true,
    useValue: {
      key: 'purchases',
      load: () =>
        import('@features/procurement/purchases/reporting/components/purchase-report-action/purchase-report-action.component').then(
          (module) => module.PurchaseReportActionComponent,
        ),
    },
  },
  {
    provide: REPORT_ACTION_HANDLERS,
    multi: true,
    useValue: {
      key: 'purchaseInventory',
      load: () =>
        import('@features/procurement/purchases/reporting/components/purchase-inventory-report-action/purchase-inventory-report-action.component').then(
          (module) => module.PurchaseInventoryReportActionComponent,
        ),
    },
  },
  {
    provide: REPORT_ACTION_HANDLERS,
    multi: true,
    useValue: {
      key: 'invoices',
      load: () =>
        import('@features/sales/invoices/reporting/components/invoice-report-action/invoice-report-action.component').then(
          (module) => module.InvoiceReportActionComponent,
        ),
    },
  },
  {
    provide: REPORT_ACTION_HANDLERS,
    multi: true,
    useValue: {
      key: 'customerBalanceMovements',
      load: () =>
        import('@features/partners/customers/reporting/components/customer-balance-movements-report-action/customer-balance-movements-report-action.component').then(
          (module) => module.CustomerBalanceMovementsReportActionComponent,
        ),
    },
  },
  {
    provide: REPORT_ACTION_HANDLERS,
    multi: true,
    useValue: {
      key: 'accountsReceivable',
      load: () =>
        import('@features/finance/treasury/receivables/reporting/components/receivable-report-action/receivable-report-action.component').then(
          (module) => module.ReceivableReportActionComponent,
        ),
    },
  },
  {
    provide: REPORT_ACTION_HANDLERS,
    multi: true,
    useValue: {
      key: 'accountsPayable',
      load: () =>
        import('@features/finance/treasury/payables/reporting/components/payable-report-action/payable-report-action.component').then(
          (module) => module.PayableReportActionComponent,
        ),
    },
  },
  {
    provide: REPORT_ACTION_HANDLERS,
    multi: true,
    useValue: {
      key: 'cashClosing',
      load: () =>
        import('@features/finance/treasury/reporting/components/cash-closing-report-action/cash-closing-report-action.component').then(
          (module) => module.CashClosingReportActionComponent,
        ),
    },
  },
  {
    provide: REPORT_ACTION_HANDLERS,
    multi: true,
    useValue: {
      key: 'sales',
      load: () =>
        import('@features/analytics/dashboard/reporting/components/sales-report-action/sales-report-action.component').then(
          (module) => module.SalesReportActionComponent,
        ),
    },
  },
  {
    provide: REPORT_ACTION_HANDLERS,
    multi: true,
    useValue: {
      key: 'topProducts',
      load: () =>
        import('@features/analytics/dashboard/reporting/components/top-products-report-action/top-products-report-action.component').then(
          (module) => module.TopProductsReportActionComponent,
        ),
    },
  },
  {
    provide: REPORT_ACTION_HANDLERS,
    multi: true,
    useValue: {
      key: 'returns',
      load: () =>
        import('@features/sales/invoices/reporting/components/returns-report-action/returns-report-action.component').then(
          (module) => module.ReturnsReportActionComponent,
        ),
    },
  },
  {
    provide: REPORT_ACTION_HANDLERS,
    multi: true,
    useValue: {
      key: 'purchaseReturns',
      load: () =>
        import('@features/procurement/purchases/reporting/components/purchase-returns-report-action/purchase-returns-report-action.component').then(
          (module) => module.PurchaseReturnsReportActionComponent,
        ),
    },
  },
];
