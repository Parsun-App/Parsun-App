export enum DashboardPermission {
  VIEW = 'DASHBOARD_VIEW',
  REPORT_SALES = 'SALES_INVOICES_INVOICES_REPORT_SALES',
  REPORT_TOP_PRODUCTS = 'SALES_INVOICES_INVOICES_REPORT_TOP_PRODUCTS',
}

export const DASHBOARD_PERMISSIONS = [
  { code: DashboardPermission.VIEW, labelKey: 'analytics.dashboard.permissions.view' },
  {
    code: DashboardPermission.REPORT_SALES,
    labelKey: 'platform.auth.permissions.sales_invoices_invoices.report_sales',
  },
  {
    code: DashboardPermission.REPORT_TOP_PRODUCTS,
    labelKey: 'platform.auth.permissions.sales_invoices_invoices.report_top_products',
  },
] as const;
