export interface CatalogPdfFilters {
  search?: string;
  categoryIds?: string[];
  warehouseIds?: string[];
  withStock?: boolean;
  lowStock?: boolean;
  groupBy?: 'warehouse' | 'product';
}
