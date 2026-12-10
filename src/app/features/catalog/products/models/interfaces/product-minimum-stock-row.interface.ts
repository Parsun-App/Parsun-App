import type { ProductStockByWarehouse } from '@features/catalog/products/models/interfaces/product-stock-by-warehouse.interface';

export type ProductMinimumStockRow = Pick<
  ProductStockByWarehouse,
  'warehouseId' | 'minimumStock' | 'quantity'
>;
