import { describe, it, expect } from 'vitest';
import type { ProductMinimumStockRow } from '@features/catalog/products/models/interfaces/product-minimum-stock-row.interface';
import type { ProductStockByWarehouse } from '@features/catalog/products/models/interfaces/product-stock-by-warehouse.interface';

describe('ProductMinimumStockRow type', () => {
  it('should only expose warehouse, minimum stock and quantity', () => {
    const row: ProductMinimumStockRow = {
      warehouseId: 'wh-001',
      minimumStock: 22,
      quantity: 8,
    };

    expect(row.warehouseId).toBe('wh-001');
    expect(row.minimumStock).toBe(22);
    expect(row.quantity).toBe(8);
  });

  it('should be assignable from a warehouse stock row', () => {
    const stock: ProductStockByWarehouse = {
      warehouseId: 'wh-001',
      warehouseName: 'Main Warehouse',
      quantity: 8,
      minimumStock: 22,
      lastMovementAt: null,
    };

    const row: ProductMinimumStockRow = stock;

    expect(row.warehouseId).toBe('wh-001');
  });
});
