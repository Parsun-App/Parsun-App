export interface OrdersPdfFilters {
  customerId?: string;
  dateFrom?: string;
  dateTo?: string;
  statuses?: string[];
  productIds?: string[];
  categoryIds?: string[];
  createdBy?: string;
}

export interface OrderPdfFilters {}
