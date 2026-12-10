import { describe, expect, it } from 'vitest';
import { orderLinesToForm, quoteLinesToForm } from './sales-line.mapper';

describe('sales line mapper', () => {
  it('keeps the base unit when loading order lines', () => {
    const [line] = orderLinesToForm([
      {
        id: 'line-1',
        productId: 'product-1',
        productName: 'Harina',
        productCode: 'PRD-1',
        quantity: 2,
        unitPrice: 10,
        subtotal: 20,
        baseUnit: 'KG',
        sellByLot: false,
        warehouseAllocations: [],
        warehouseStocks: [],
      },
    ]);

    expect(line.baseUnit).toBe('KG');
  });

  it('keeps the base unit when loading quote lines', () => {
    const [line] = quoteLinesToForm([
      {
        id: 'line-1',
        productId: 'product-1',
        productName: 'Tornillo',
        productCode: 'PRD-1',
        quantity: 2,
        unitPrice: 10,
        subtotal: 20,
        baseUnit: 'UNIT',
        sellByLot: true,
        unitsPerLot: 5,
        allocations: [],
        warehouseStocks: [],
      },
    ]);

    expect(line.baseUnit).toBe('UNIT');
    expect(line.sellByLot).toBe(true);
    expect(line.unitsPerLot).toBe(5);
  });
});
