import { describe, expect, it } from 'vitest';
import { orderDetailsToForm, orderLinesToForm, quoteLinesToForm } from './sales-line.mapper';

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

  it('treats the order own reservation as available when loading the order for edit', () => {
    const [line] = orderDetailsToForm({
      id: 'order-1',
      orderNumber: 'ORD-1',
      customerId: 'customer-1',
      customerAlias: 'Customer',
      customerLegalName: 'Customer',
      status: 'DRAFT' as never,
      notes: null,
      totalAmount: 10,
      createdAt: '',
      updatedAt: '',
      items: [
        {
          id: 'line-1',
          productId: 'product-1',
          productName: 'Harina',
          productCode: 'PRD-1',
          quantity: 6,
          unitPrice: 10,
          subtotal: 60,
          warehouseAllocations: [
            {
              warehouseId: 'w1',
              warehouseCode: 'W1',
              warehouseName: 'Main',
              available: 2,
              allocated: 6,
            },
          ],
          warehouseStocks: [
            {
              warehouseId: 'w1',
              warehouseCode: 'W1',
              warehouseName: 'Main',
              quantity: 10,
              reserved: 8,
              available: 2,
            },
          ],
        },
      ],
    });

    expect(line.stock[0].available).toBe(8);
    expect(line.stock[0].reserved).toBe(2);
    expect(line.warehouseAllocations[0].available).toBe(8);
  });
});
