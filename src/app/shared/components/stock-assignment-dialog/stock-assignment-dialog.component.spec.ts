import { TestBed } from '@angular/core/testing';
import { describe, expect, it, beforeEach, vi } from 'vitest';
import { of } from 'rxjs';
import { MessageService } from 'primeng/api';
import {
  StockAssignmentDialogComponent,
  StockDocumentType,
} from '@shared/components/stock-assignment-dialog/stock-assignment-dialog.component';
import { OrderApiService } from '@features/sales/orders/services/api/order-api.service';
import { QuoteApiService } from '@features/sales/quotes/services/api/quote-api.service';
import { OrderDetails } from '@features/sales/orders/models/interfaces/order-details.interface';
import { QuoteDetails } from '@features/sales/quotes/models/interfaces/quote-details.interface';
import { OrderStatus } from '@features/sales/orders/models/enums/order-status.enum';
import { QuoteStatus } from '@features/sales/quotes/models/enums/quote-status.enum';

const quoteDetails: QuoteDetails = {
  id: 'quote-1',
  quoteNumber: 'PRE-2026-0122',
  customerId: 'customer-1',
  customerName: 'Ana Pérez',
  customerRif: 'V-12345678',
  createdBy: 'user-1',
  createdByName: 'Gabriel',
  status: QuoteStatus.CUSTOMER_DRAFT,
  notes: null,
  subtotal: 21,
  lines: [
    {
      id: 'line-1',
      productId: 'product-1',
      productName: 'Ground coffee',
      productCode: 'PRD-0001',
      quantity: 21,
      unitPrice: 1,
      subtotal: 21,
      allocations: [
        { warehouseId: 'wh-reserve', warehouseName: 'Reserve warehouse', allocatedQuantity: 21 },
      ],
      warehouseStocks: [
        { warehouseId: 'wh-reserve', warehouseName: 'Reserve warehouse', available: 57 },
        { warehouseId: 'wh-main', warehouseName: 'Main warehouse', available: -1 },
      ],
    },
  ],
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
};

const orderDetails: OrderDetails = {
  id: 'order-1',
  orderNumber: 'PED-2026-0122',
  customerId: 'customer-1',
  customerAlias: 'Ana Pérez',
  customerLegalName: 'Ana Pérez',
  status: OrderStatus.CUSTOMER_DRAFT,
  notes: null,
  totalAmount: 21,
  items: [
    {
      id: 'item-1',
      productId: 'product-1',
      productName: 'Ground coffee',
      productCode: 'PRD-0001',
      quantity: 21,
      unitPrice: 1,
      subtotal: 21,
      warehouseAllocations: [
        {
          warehouseId: 'wh-reserve',
          warehouseCode: 'RES',
          warehouseName: 'Reserve warehouse',
          available: 57,
          allocated: 21,
        },
      ],
      warehouseStocks: [
        {
          warehouseId: 'wh-reserve',
          warehouseCode: 'RES',
          warehouseName: 'Reserve warehouse',
          quantity: 57,
          reserved: 0,
          available: 57,
        },
        {
          warehouseId: 'wh-main',
          warehouseCode: 'MAIN',
          warehouseName: 'Main warehouse',
          quantity: 0,
          reserved: 1,
          available: -1,
        },
      ],
    },
  ],
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
};

describe('StockAssignmentDialogComponent', () => {
  const orderApi = { getById: vi.fn(), update: vi.fn() };
  const quoteApi = { getById: vi.fn(), update: vi.fn() };

  beforeEach(() => {
    orderApi.getById.mockReturnValue(of(orderDetails));
    quoteApi.getById.mockReturnValue(of(quoteDetails));

    TestBed.configureTestingModule({
      providers: [
        { provide: OrderApiService, useValue: orderApi },
        { provide: QuoteApiService, useValue: quoteApi },
        { provide: MessageService, useValue: { add: vi.fn() } },
      ],
    });
  });

  function create(
    documentType: StockDocumentType,
    documentId: string,
  ): StockAssignmentDialogComponent {
    const fixture = TestBed.createComponent(StockAssignmentDialogComponent);
    fixture.componentRef.setInput('documentType', documentType);
    fixture.componentRef.setInput('documentId', documentId);
    fixture.componentInstance.ngOnChanges();
    return fixture.componentInstance;
  }

  it('shows only warehouses with positive availability for quotes', () => {
    const component = create('quote', quoteDetails.id);
    const entries = component.lines()[0].entries;

    expect(entries.map((entry) => entry.warehouseId)).toEqual(['wh-reserve']);
  });

  it('shows only warehouses with positive availability for orders', () => {
    const component = create('order', orderDetails.id);
    const entries = component.lines()[0].entries;

    expect(entries.map((entry) => entry.warehouseId)).toEqual(['wh-reserve']);
  });

  it('keeps an already allocated warehouse when its availability is zero', () => {
    quoteApi.getById.mockReturnValueOnce(
      of({
        ...quoteDetails,
        lines: [
          {
            ...quoteDetails.lines[0],
            allocations: [
              ...quoteDetails.lines[0].allocations,
              { warehouseId: 'wh-main', warehouseName: 'Main warehouse', allocatedQuantity: 2 },
            ],
          },
        ],
      }),
    );

    const component = create('quote', quoteDetails.id);

    expect(component.lines()[0].entries.map((entry) => entry.warehouseId)).toEqual([
      'wh-reserve',
      'wh-main',
    ]);
  });

  it('does not flag over stock when the exact quantity is assigned', () => {
    const component = create('quote', quoteDetails.id);
    const [state] = component.lineStates();

    expect(state.total).toBe(21);
    expect(state.matches).toBe(true);
    expect(state.overStock).toBe(false);
    expect(component.isValid()).toBe(true);
  });

  it('clears an empty allocation to zero without going negative', () => {
    const component = create('quote', quoteDetails.id);

    component.updateAllocation(0, 0, null);

    expect(component.lines()[0].entries[0].allocated).toBe(0);
    expect(component.isValid()).toBe(false);
  });

  it('caps allocations at the requested quantity', () => {
    const component = create('quote', quoteDetails.id);

    component.updateAllocation(0, 0, 1000);

    expect(component.lines()[0].entries[0].allocated).toBe(21);
  });

  it('auto-assigns stock from the warehouse with the most availability first', () => {
    quoteApi.getById.mockReturnValueOnce(
      of({
        ...quoteDetails,
        lines: [
          {
            ...quoteDetails.lines[0],
            quantity: 25,
            allocations: [],
            warehouseStocks: [
              { warehouseId: 'wh-small', warehouseName: 'Small', available: 5 },
              { warehouseId: 'wh-large', warehouseName: 'Large', available: 20 },
              { warehouseId: 'wh-medium', warehouseName: 'Medium', available: 10 },
            ],
          },
        ],
      }),
    );

    const component = create('quote', quoteDetails.id);
    const entries = component.lines()[0].entries;

    expect(entries.map((entry) => entry.warehouseId)).toEqual([
      'wh-large',
      'wh-medium',
      'wh-small',
    ]);
    expect(entries.map((entry) => entry.allocated)).toEqual([20, 5, 0]);
  });

  it('reassigns existing split allocations to the warehouse with enough stock', () => {
    quoteApi.getById.mockReturnValueOnce(
      of({
        ...quoteDetails,
        lines: [
          {
            ...quoteDetails.lines[0],
            quantity: 122,
            allocations: [
              { warehouseId: 'wh-large', warehouseName: 'Large', allocatedQuantity: 68 },
              { warehouseId: 'wh-medium', warehouseName: 'Medium', allocatedQuantity: 32 },
              { warehouseId: 'wh-small', warehouseName: 'Small', allocatedQuantity: 22 },
            ],
            warehouseStocks: [
              { warehouseId: 'wh-small', warehouseName: 'Small', available: 22 },
              { warehouseId: 'wh-large', warehouseName: 'Large', available: 213 },
              { warehouseId: 'wh-medium', warehouseName: 'Medium', available: 32 },
            ],
          },
        ],
      }),
    );

    const component = create('quote', quoteDetails.id);
    const entries = component.lines()[0].entries;

    expect(entries.map((entry) => entry.warehouseId)).toEqual([
      'wh-large',
      'wh-medium',
      'wh-small',
    ]);
    expect(entries.map((entry) => entry.allocated)).toEqual([122, 0, 0]);
  });

  it('caps each allocation by the requested quantity', () => {
    quoteApi.getById.mockReturnValueOnce(
      of({
        ...quoteDetails,
        lines: [
          {
            ...quoteDetails.lines[0],
            quantity: 12,
            allocations: [],
            warehouseStocks: [{ warehouseId: 'wh-large', warehouseName: 'Large', available: 20 }],
          },
        ],
      }),
    );

    const component = create('quote', quoteDetails.id);

    component.updateAllocation(0, 0, 20);

    expect(component.lines()[0].entries[0].allocated).toBe(12);
    expect(component.maxAllocation(0, 0)).toBe(12);
  });

  it('caps the remaining allocation by what is left of the requested quantity', () => {
    quoteApi.getById.mockReturnValueOnce(
      of({
        ...quoteDetails,
        lines: [
          {
            ...quoteDetails.lines[0],
            quantity: 20,
            allocations: [],
            warehouseStocks: [
              { warehouseId: 'wh-a', warehouseName: 'A', available: 20 },
              { warehouseId: 'wh-b', warehouseName: 'B', available: 20 },
            ],
          },
        ],
      }),
    );

    const component = create('quote', quoteDetails.id);

    expect(component.lines()[0].entries.map((entry) => entry.allocated)).toEqual([20, 0]);

    component.updateAllocation(0, 0, 15);
    expect(component.lines()[0].entries.map((entry) => entry.allocated)).toEqual([15, 0]);
    expect(component.maxAllocation(0, 1)).toBe(5);

    component.updateAllocation(0, 1, 10);
    expect(component.lines()[0].entries.map((entry) => entry.allocated)).toEqual([15, 5]);
  });

  it('adds the order own reservation back to the editable available stock', () => {
    orderApi.getById.mockReturnValueOnce(
      of({
        ...orderDetails,
        items: [
          {
            ...orderDetails.items[0],
            quantity: 6,
            warehouseAllocations: [
              {
                warehouseId: 'wh-reserve',
                warehouseCode: 'RES',
                warehouseName: 'Reserve warehouse',
                available: 2,
                allocated: 6,
              },
            ],
            warehouseStocks: [
              {
                warehouseId: 'wh-reserve',
                warehouseCode: 'RES',
                warehouseName: 'Reserve warehouse',
                quantity: 10,
                reserved: 8,
                available: 2,
              },
            ],
          },
        ],
      }),
    );

    const component = create('order', orderDetails.id);
    const [entry] = component.lines()[0].entries;

    expect(entry.available).toBe(8);
    expect(entry.reserved).toBe(2);
    expect(entry.allocated).toBe(6);
    expect(component.isValid()).toBe(true);
  });
});
