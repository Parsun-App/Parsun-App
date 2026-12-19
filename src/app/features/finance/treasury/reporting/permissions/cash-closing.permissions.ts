export enum CashClosingPermission {
  REPORT_PDF = 'FINANCE_TREASURY_CASH_CLOSING_REPORT_PDF',
}

export const CASH_CLOSING_PERMISSIONS = [
  {
    code: CashClosingPermission.REPORT_PDF,
    labelKey: 'finance.treasury.cashClosing.permissions.reportPdf',
  },
] as const;
