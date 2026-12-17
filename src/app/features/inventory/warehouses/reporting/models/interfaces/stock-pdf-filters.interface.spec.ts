import { describe, it, expect } from 'vitest';
import type { StockPdfFilters } from '@features/inventory/warehouses/reporting/models/interfaces/stock-pdf-filters.interface';

describe('StockPdfFilters interface', () => {
  it('should have all optional properties', () => {
    const filters: StockPdfFilters = {
      warehouseIds: ['wh-001'],
      categoryIds: ['cat-001'],
      withStock: true,
      lowStock: false,
      groupBy: 'product',
    };

    expect(filters.warehouseIds).toEqual(['wh-001']);
    expect(filters.categoryIds).toEqual(['cat-001']);
    expect(filters.withStock).toBe(true);
    expect(filters.lowStock).toBe(false);
    expect(filters.groupBy).toBe('product');
  });

  it('should allow empty object', () => {
    const filters: StockPdfFilters = {};
    expect(filters).toEqual({});
  });

  it('should allow partial properties', () => {
    const filters: StockPdfFilters = { lowStock: true };
    expect(filters.lowStock).toBe(true);
    expect(filters.warehouseIds).toBeUndefined();
  });
});
