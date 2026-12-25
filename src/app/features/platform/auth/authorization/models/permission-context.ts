import { BusinessModule } from '@features/platform/auth/user/models/enums/business-module.enum';

const ROUTE_MODULES: ReadonlyArray<readonly [string, BusinessModule]> = [
  ['/platform/users', BusinessModule.USERS],
  ['/platform/roles', BusinessModule.ROLES],
  ['/platform/departments', BusinessModule.DEPARTMENTS],
  ['/catalog/products', BusinessModule.CATALOG_PRODUCTS],
  ['/catalog/categories', BusinessModule.CATALOG_CATEGORIES],
  ['/catalog/price-types', BusinessModule.CATALOG_PRICES],
  ['/inventory/warehouses/stock', BusinessModule.INVENTORY_WAREHOUSES],
  ['/inventory/warehouses/movements', BusinessModule.INVENTORY_WAREHOUSES],
  ['/inventory/warehouses', BusinessModule.INVENTORY_WAREHOUSES],
  ['/sales/quotes', BusinessModule.SALES_QUOTES],
  ['/sales/orders', BusinessModule.SALES_ORDERS],
  ['/partners/customers', BusinessModule.CONTACTS_CUSTOMERS],
  ['/partners/suppliers', BusinessModule.CONTACTS_SUPPLIERS],
  ['/procurement/purchases', BusinessModule.PURCHASES],
  ['/procurement/purchase-returns', BusinessModule.PURCHASES_RETURNS],
  ['/sales/invoices', BusinessModule.SALES_INVOICES_INVOICES],
  ['/sales/returns', BusinessModule.SALES_INVOICES_RETURNS],
  ['/sales/credit-notes', BusinessModule.SALES_INVOICES_CREDIT_NOTES],
  ['/sales/debit-notes', BusinessModule.SALES_INVOICES_DEBIT_NOTES],
  ['/finance/treasury/receivables', BusinessModule.FINANCE_RECEIVABLES],
  ['/finance/treasury/payables', BusinessModule.FINANCE_PAYABLES],
  ['/finance/treasury/payment-methods', BusinessModule.FINANCE_PAYMENT_METHODS],
  ['/analytics/dashboard', BusinessModule.DASHBOARD],
];

const CUSTOMER_BALANCE_PATTERN = /^\/partners\/customers\/[^/]+\/balance(?:\/|$|\?)/;

export function moduleForUrl(url: string): BusinessModule | null {
  if (CUSTOMER_BALANCE_PATTERN.test(url)) return BusinessModule.CONTACTS_CUSTOMERS;
  const match = ROUTE_MODULES.find(([prefix]) => url.startsWith(prefix));
  return match ? match[1] : null;
}
