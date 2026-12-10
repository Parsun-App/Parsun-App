import { describe, expect, it } from 'vitest';
import {
  bulkStockIssueFor,
  maxAllocationFor,
  requiredStockFor,
  stockMultiplierFor,
} from '@shared/utils/bulk-stock';

const item = {
  productId: 'p1',
  quantity: 5,
  stock: [
    { warehouseId: 'wh1', available: 10 },
    { warehouseId: 'wh2', available: 2 },
  ],
  warehouseAllocations: [
    { warehouseId: 'wh1', allocated: 5 },
    { warehouseId: 'wh2', allocated: 0 },
  ],
};

describe('bulk stock helpers', () => {
  it('should never use a multiplier lower than one', () => {
    expect(stockMultiplierFor(0)).toBe(1);
    expect(stockMultiplierFor(3)).toBe(3);
  });

  it('should multiply the line quantity by the customer count', () => {
    expect(requiredStockFor(5, 3)).toBe(15);
  });

  it('should divide the available stock by the customer count', () => {
    expect(maxAllocationFor(10, 3)).toBeCloseTo(3.333, 3);
  });

  it('should not report an issue for a single invoice', () => {
    expect(bulkStockIssueFor(item, 1)).toBeNull();
  });

  it('should report the total shortage for three customers', () => {
    expect(bulkStockIssueFor(item, 3)).toEqual({
      productId: 'p1',
      required: 15,
      available: 12,
      warehouseId: null,
    });
  });

  it('should report a warehouse shortage using the multiplied allocation', () => {
    const issue = bulkStockIssueFor({ ...item, stock: [{ warehouseId: 'wh1', available: 14 }] }, 3);

    expect(issue).toEqual({
      productId: 'p1',
      required: 15,
      available: 14,
      warehouseId: null,
    });
  });

  it('should report no issue when the total stock is enough', () => {
    const enough = {
      ...item,
      stock: [
        { warehouseId: 'wh1', available: 20 },
        { warehouseId: 'wh2', available: 5 },
      ],
    };

    expect(bulkStockIssueFor(enough, 3)).toBeNull();
  });
});
