export type CashClosingReportType = 'detail' | 'summary';

export interface CashClosingReportFilters {
  date?: string;
  reportType: CashClosingReportType;
}
