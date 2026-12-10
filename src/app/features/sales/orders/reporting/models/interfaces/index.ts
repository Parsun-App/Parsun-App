export interface OrdersPdfFilters {
  customerId?: string;
  dateFrom?: string;
  dateTo?: string;
  statuses?: string[];
  productIds?: string[];
  categoryIds?: string[];
  createdBy?: string;
  mode?: 'SIMPLE' | 'DETAILED' | 'simple' | 'detailed';
}

export interface OrderPdfFilters {
  mode?: 'simple' | 'detailed';
}
