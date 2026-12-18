export interface SalesReportFilters {
  dateFrom?: string;
  dateTo?: string;
  limit?: number | null;
  customerIds?: string[];
}

export interface SalesReportSelection {
  id: string;
  label: string;
}
