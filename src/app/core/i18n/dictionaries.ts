import esForms from '@core/forms/i18n/es.json';
import enForms from '@core/forms/i18n/en.json';
import esLayouts from '@core/layouts/i18n/es.json';
import enLayouts from '@core/layouts/i18n/en.json';
import esPdfViewer from '@core/pdf-viewer/i18n/es.json';
import enPdfViewer from '@core/pdf-viewer/i18n/en.json';
import esPendingTabs from '@core/pending-tabs/i18n/es.json';
import enPendingTabs from '@core/pending-tabs/i18n/en.json';
import esShortcuts from '@core/shortcuts/i18n/es.json';
import enShortcuts from '@core/shortcuts/i18n/en.json';
import esDashboard from '@features/analytics/dashboard/i18n/es.json';
import enDashboard from '@features/analytics/dashboard/i18n/en.json';
import esCategories from '@features/catalog/categories/i18n/es.json';
import enCategories from '@features/catalog/categories/i18n/en.json';
import esPriceTypes from '@features/catalog/price-types/i18n/es.json';
import enPriceTypes from '@features/catalog/price-types/i18n/en.json';
import esProducts from '@features/catalog/products/i18n/es.json';
import enProducts from '@features/catalog/products/i18n/en.json';
import esInvoices from '@features/sales/invoices/i18n/es.json';
import enInvoices from '@features/sales/invoices/i18n/en.json';
import esCreditNotes from '@features/sales/invoices/credit-notes/i18n/es.json';
import enCreditNotes from '@features/sales/invoices/credit-notes/i18n/en.json';
import esDebitNotes from '@features/sales/invoices/debit-notes/i18n/es.json';
import enDebitNotes from '@features/sales/invoices/debit-notes/i18n/en.json';
import esReturns from '@features/sales/invoices/returns/i18n/es.json';
import enReturns from '@features/sales/invoices/returns/i18n/en.json';
import esPurchaseReturns from '@features/procurement/purchase-returns/i18n/es.json';
import enPurchaseReturns from '@features/procurement/purchase-returns/i18n/en.json';
import esInvoiceMessages from '@features/sales/invoices/messages/i18n/es.json';
import enInvoiceMessages from '@features/sales/invoices/messages/i18n/en.json';
import esPaymentMethods from '@features/finance/treasury/payment-methods/i18n/es.json';
import enPaymentMethods from '@features/finance/treasury/payment-methods/i18n/en.json';
import esPayments from '@features/finance/treasury/payments/i18n/es.json';
import enPayments from '@features/finance/treasury/payments/i18n/en.json';
import esReceivables from '@features/finance/treasury/receivables/i18n/es.json';
import enReceivables from '@features/finance/treasury/receivables/i18n/en.json';
import esWarehouses from '@features/inventory/warehouses/i18n/es.json';
import enWarehouses from '@features/inventory/warehouses/i18n/en.json';
import esCustomers from '@features/partners/customers/i18n/es.json';
import enCustomers from '@features/partners/customers/i18n/en.json';
import esCustomerMessages from '@features/partners/customers/messages/i18n/es.json';
import enCustomerMessages from '@features/partners/customers/messages/i18n/en.json';
import esSuppliers from '@features/partners/suppliers/i18n/es.json';
import enSuppliers from '@features/partners/suppliers/i18n/en.json';
import esSupplierMessages from '@features/partners/suppliers/messages/i18n/es.json';
import enSupplierMessages from '@features/partners/suppliers/messages/i18n/en.json';
import esAuthDepartment from '@features/platform/auth/department/i18n/es.json';
import enAuthDepartment from '@features/platform/auth/department/i18n/en.json';
import esAuth from '@features/platform/auth/i18n/es.json';
import enAuth from '@features/platform/auth/i18n/en.json';
import esAuthMessages from '@features/platform/auth/messages/i18n/es.json';
import enAuthMessages from '@features/platform/auth/messages/i18n/en.json';
import esAuthRole from '@features/platform/auth/role/i18n/es.json';
import enAuthRole from '@features/platform/auth/role/i18n/en.json';
import esAuthUser from '@features/platform/auth/user/i18n/es.json';
import enAuthUser from '@features/platform/auth/user/i18n/en.json';
import esAuthUserMessages from '@features/platform/auth/user/messages/i18n/es.json';
import enAuthUserMessages from '@features/platform/auth/user/messages/i18n/en.json';
import esCompany from '@features/platform/company/i18n/es.json';
import enCompany from '@features/platform/company/i18n/en.json';
import esNotifications from '@features/platform/notifications/i18n/es.json';
import enNotifications from '@features/platform/notifications/i18n/en.json';
import esPurchases from '@features/procurement/purchases/i18n/es.json';
import enPurchases from '@features/procurement/purchases/i18n/en.json';
import esPurchaseMessages from '@features/procurement/purchases/messages/i18n/es.json';
import enPurchaseMessages from '@features/procurement/purchases/messages/i18n/en.json';
import esOrders from '@features/sales/orders/i18n/es.json';
import enOrders from '@features/sales/orders/i18n/en.json';
import esOrderMessages from '@features/sales/orders/messages/i18n/es.json';
import enOrderMessages from '@features/sales/orders/messages/i18n/en.json';
import esQuotes from '@features/sales/quotes/i18n/es.json';
import enQuotes from '@features/sales/quotes/i18n/en.json';
import esQuoteMessages from '@features/sales/quotes/messages/i18n/es.json';
import enQuoteMessages from '@features/sales/quotes/messages/i18n/en.json';
import esShared from '@shared/i18n/es.json';
import enShared from '@shared/i18n/en.json';
import esAudit from '@features/platform/audit/i18n/es.json';
import enAudit from '@features/platform/audit/i18n/en.json';
import esPayables from '@features/finance/treasury/payables/i18n/es.json';
import enPayables from '@features/finance/treasury/payables/i18n/en.json';
import esCashClosing from '@features/finance/treasury/reporting/i18n/es.json';
import enCashClosing from '@features/finance/treasury/reporting/i18n/en.json';

export const spanish: Readonly<Record<string, string>> = {
  ...esForms,
  ...esLayouts,
  ...esPdfViewer,
  ...esPendingTabs,
  ...esShortcuts,
  ...esDashboard,
  ...esCategories,
  ...esPriceTypes,
  ...esProducts,
  ...esInvoices,
  ...esCreditNotes,
  ...esDebitNotes,
  ...esReturns,
  ...esPurchaseReturns,
  ...esInvoiceMessages,
  ...esPaymentMethods,
  ...esPayments,
  ...esReceivables,
  ...esWarehouses,
  ...esCustomers,
  ...esCustomerMessages,
  ...esSuppliers,
  ...esSupplierMessages,
  ...esAuthDepartment,
  ...esAuth,
  ...esAuthMessages,
  ...esAuthRole,
  ...esAuthUser,
  ...esAuthUserMessages,
  ...esCompany,
  ...esNotifications,
  ...esPurchases,
  ...esPurchaseMessages,
  ...esOrders,
  ...esOrderMessages,
  ...esQuotes,
  ...esQuoteMessages,
  ...esShared,
  ...esAudit,
  ...esPayables,
  ...esCashClosing,
};

export const english: Readonly<Record<string, string>> = {
  ...enForms,
  ...enLayouts,
  ...enPdfViewer,
  ...enPendingTabs,
  ...enShortcuts,
  ...enDashboard,
  ...enCategories,
  ...enPriceTypes,
  ...enProducts,
  ...enInvoices,
  ...enCreditNotes,
  ...enDebitNotes,
  ...enReturns,
  ...enPurchaseReturns,
  ...enInvoiceMessages,
  ...enPaymentMethods,
  ...enPayments,
  ...enReceivables,
  ...enWarehouses,
  ...enCustomers,
  ...enCustomerMessages,
  ...enSuppliers,
  ...enSupplierMessages,
  ...enAuthDepartment,
  ...enAuth,
  ...enAuthMessages,
  ...enAuthRole,
  ...enAuthUser,
  ...enAuthUserMessages,
  ...enCompany,
  ...enNotifications,
  ...enPurchases,
  ...enPurchaseMessages,
  ...enOrders,
  ...enOrderMessages,
  ...enQuotes,
  ...enQuoteMessages,
  ...enShared,
  ...enAudit,
  ...enPayables,
  ...enCashClosing,
};
