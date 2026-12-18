export interface StockPdfFilters {
  warehouseIds?: string[];
  categoryIds?: string[];
  withStock?: boolean;
  lowStock?: boolean;
  groupBy?: 'warehouse' | 'product';
}
