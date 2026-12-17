export interface InvoicesPdfFilters {
  dateFrom?: string;
  dateTo?: string;
  customerId?: string;
  statuses?: string[];
  productIds?: string[];
  categoryIds?: string[];
  mode?: 'SIMPLE' | 'DETAILED';
}
