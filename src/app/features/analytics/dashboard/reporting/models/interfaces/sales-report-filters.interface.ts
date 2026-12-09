export type SalesReportMode = 'SIMPLE' | 'DETAILED';

export interface SalesReportFilters {
  dateFrom?: string;
  dateTo?: string;
  mode: SalesReportMode;
  customerIds?: string[];
}

export interface SalesReportSelection {
  id: string;
  label: string;
}
