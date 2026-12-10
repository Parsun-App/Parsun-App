import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { MessageService } from 'primeng/api';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NavigationHistoryService } from '@core/navigation/navigation-history.service';
import { RecordSelectionService } from '@core/layouts/services/record-selection.service';
import { ProductApiService } from '@features/catalog/products/services/api/product-api.service';
import { InvoiceApiService } from '@features/sales/invoices/invoices/services/api/invoice-api.service';
import { InvoiceDetails } from '@features/sales/invoices/invoices/models/interfaces/invoice-details.interface';
import { InvoiceList } from '@features/sales/invoices/invoices/models/interfaces/invoice-list.interface';
import { InvoiceStatus } from '@features/sales/invoices/invoices/models/enums/invoice-status.enum';
import { PaymentType } from '@features/sales/invoices/invoices/models/enums/payment-type.enum';
import { ReturnApplicationService } from '@features/sales/invoices/returns/services/application/return-application.service';
import { WarehouseApiService } from '@features/inventory/warehouses/services/api/warehouse-api.service';
import { SingleWarehouseResolverService } from '@features/inventory/warehouses/services/application/single-warehouse-resolver.service';
import { ReturnFormPageComponent } from '@features/sales/invoices/returns/pages/return-form-page/return-form-page.component';

const invoiceListItem: InvoiceList = {
  id: 'invoice-1',
  invoiceNumber: 'FAC-001',
  customerId: 'customer-1',
  customerName: 'Cliente Uno',
  status: InvoiceStatus.PAID,
  statusLabel: 'Pagada',
  paymentType: PaymentType.CASH,
  subtotal: 20,
  total: 20,
  paidAmount: 20,
  creditApplied: 0,
  debitApplied: 0,
  lineCount: 2,
  orderId: null,
  orderNumber: null,
  createdAt: '2026-01-01',
  returnStatus: null,
};

const invoiceDetails: InvoiceDetails = {
  id: 'invoice-1',
  invoiceNumber: 'FAC-001',
  customerId: 'customer-1',
  customerName: 'Cliente Uno',
  customerRif: 'J-1',
  createdBy: 'user-1',
  createdByName: 'Usuario',
  orderId: null,
  orderNumber: null,
  status: InvoiceStatus.PAID,
  statusLabel: 'Pagada',
  paymentType: PaymentType.CASH,
  notes: null,
  subtotal: 20,
  creditApplied: 0,
  debitApplied: 0,
  total: 20,
  notesList: [],
  cancelledAt: null,
  cancelledReason: null,
  createdAt: '2026-01-01',
  updatedAt: '2026-01-01',
  lines: [
    {
      id: 'line-1',
      productId: 'product-unit',
      productName: 'Producto Unitario',
      productCode: 'P-1',
      quantity: 5,
      unitPrice: 2,
      lineTotal: 10,
      warehouseAllocations: [],
      returnedQuantity: 0,
    },
    {
      id: 'line-2',
      productId: 'product-weight',
      productName: 'Producto por Peso',
      productCode: 'P-2',
      quantity: 2.5,
      unitPrice: 4,
      lineTotal: 10,
      warehouseAllocations: [],
      returnedQuantity: 0,
    },
  ],
  returnedTotal: 0,
  returnStatus: null,
  returns: [],
};

describe('ReturnFormPageComponent', () => {
  let component: ReturnFormPageComponent;
  const messageService = { add: vi.fn() };
  const returnService = { createReturn: vi.fn(() => of({ id: 'r-1' })) };

  beforeEach(async () => {
    vi.clearAllMocks();
    await TestBed.configureTestingModule({
      imports: [ReturnFormPageComponent],
      providers: [
        provideRouter([]),
        { provide: MessageService, useValue: messageService },
        { provide: NavigationHistoryService, useValue: { back: vi.fn() } },
        { provide: RecordSelectionService, useValue: { open: vi.fn() } },
        { provide: ReturnApplicationService, useValue: returnService },
        { provide: InvoiceApiService, useValue: { getById: vi.fn(() => of(invoiceDetails)) } },
        {
          provide: ProductApiService,
          useValue: {
            getById: vi.fn((id: string) =>
              of({ id, baseUnit: id === 'product-unit' ? 'UNIT' : 'KG' }),
            ),
          },
        },
        { provide: WarehouseApiService, useValue: { getAllSimple: vi.fn(() => of([])) } },
        {
          provide: SingleWarehouseResolverService,
          useValue: { resolveForCustomer: vi.fn(() => of(null)) },
        },
      ],
    }).compileComponents();

    component = TestBed.createComponent(ReturnFormPageComponent).componentInstance;
  });

  it('selects only the invoice and derives the customer from it', () => {
    component.onInvoiceSelected(invoiceListItem);

    expect(component.form.getRawValue().customerId).toBe('customer-1');
    expect(component.form.getRawValue().invoiceId).toBe('invoice-1');
  });

  it('resolves each line base unit so unit products stay whole numbers', () => {
    component.onInvoiceSelected(invoiceListItem);

    const lines = component.returnLines();
    expect(lines.map((line) => line.baseUnit)).toEqual(['UNIT', 'KG']);
  });

  it('allows submitting when only some invoice lines are returned', () => {
    component.onInvoiceSelected(invoiceListItem);
    component.form.patchValue({ reason: 'Motivo de prueba' });
    component.returnLines.set([
      {
        invoiceLineId: 'line-1',
        productId: 'product-unit',
        productName: 'Producto Unitario',
        quantity: 2,
        warehouseId: 'warehouse-1',
        unitPrice: 2,
        warehouseAllocations: [{ warehouseId: 'warehouse-1', allocated: 2 }],
        baseUnit: 'UNIT',
      },
      {
        invoiceLineId: 'line-2',
        productId: 'product-weight',
        productName: 'Producto por Peso',
        quantity: 0,
        warehouseId: '',
        unitPrice: 4,
        warehouseAllocations: [],
        baseUnit: 'KG',
      },
    ]);

    expect(component.hasInvalidLines()).toBe(false);
    expect(component.hasReturnableLines()).toBe(true);

    component.submit();

    expect(returnService.createReturn).toHaveBeenCalledWith(
      expect.objectContaining({
        lines: [expect.objectContaining({ invoiceLineId: 'line-1', quantity: 2 })],
      }),
    );
  });
});
