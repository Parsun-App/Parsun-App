import { TestBed } from '@angular/core/testing';
import { MessageService } from 'primeng/api';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ReturnFormDialogComponent } from '@features/sales/invoices/components/return-form-dialog/return-form-dialog.component';
import { ReturnApiService } from '@features/sales/invoices/services/api/return-api.service';
import { WarehouseApiService } from '@features/inventory/warehouses/services/api/warehouse-api.service';
import { SingleWarehouseResolverService } from '@features/inventory/warehouses/services/application/single-warehouse-resolver.service';
import { ProductApiService } from '@features/catalog/products/services/api/product-api.service';
import { CompanyUnitsService } from '@core/units/company-units.service';
import { companyUnitsMock } from '@core/units/testing/company-units.mock';
import {
  InvoiceDetails,
  InvoiceLineDetail,
} from '@features/sales/invoices/models/interfaces/invoice-details.interface';
import { ReturnType } from '@features/sales/invoices/models/enums/return-type.enum';

describe('ReturnFormDialogComponent', () => {
  const returnApi = { create: vi.fn(() => of({})) };
  const warehouseApi = { getAllSimple: vi.fn(() => of([])) };
  const singleWarehouseResolver = { resolveForCustomer: vi.fn(() => of(null)) };
  const productApi = { getById: vi.fn((id: string) => of({ id, baseUnit: 'UNIT' })) };
  const messageService = { add: vi.fn() };

  let component: ReturnFormDialogComponent;

  beforeEach(async () => {
    vi.clearAllMocks();
    returnApi.create.mockReturnValue(of({}));
    warehouseApi.getAllSimple.mockReturnValue(of([]));
    singleWarehouseResolver.resolveForCustomer.mockReturnValue(of(null));
    productApi.getById.mockImplementation((id: string) => of({ id, baseUnit: 'UNIT' }));

    await TestBed.configureTestingModule({
      imports: [ReturnFormDialogComponent],
      providers: [
        { provide: ReturnApiService, useValue: returnApi },
        { provide: WarehouseApiService, useValue: warehouseApi },
        { provide: SingleWarehouseResolverService, useValue: singleWarehouseResolver },
        { provide: ProductApiService, useValue: productApi },
        { provide: MessageService, useValue: messageService },
        { provide: CompanyUnitsService, useValue: companyUnitsMock() },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(ReturnFormDialogComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('invoice', createInvoice());
    fixture.componentRef.setInput('visible', true);
    fixture.detectChanges();
    component.onVisibleChange(true);
  });

  it('enables submit when at least one of several invoice lines has quantity', () => {
    component.reason.set('Producto defectuoso');
    component.returnLines.set([
      formLine('invoice-line-1', 'product-1', 2),
      formLine('invoice-line-2', 'product-2', 0),
    ]);

    expect(component.canSubmit()).toBe(true);
  });

  it('keeps submit disabled when no line has quantity to return', () => {
    component.reason.set('Producto defectuoso');
    component.returnLines.set([
      formLine('invoice-line-1', 'product-1', 0),
      formLine('invoice-line-2', 'product-2', 0),
    ]);

    expect(component.canSubmit()).toBe(false);
  });

  it('submits only the lines with positive quantity', () => {
    component.reason.set('Producto defectuoso');
    component.returnLines.set([
      formLine('invoice-line-1', 'product-1', 2),
      formLine('invoice-line-2', 'product-2', 0),
    ]);

    component.submit();

    expect(returnApi.create).toHaveBeenCalledTimes(1);
    const [, payload] = returnApi.create.mock.calls[0];
    expect(payload.lines).toHaveLength(1);
    expect(payload.lines[0]).toEqual(
      expect.objectContaining({ invoiceLineId: 'invoice-line-1', quantity: 2 }),
    );
  });

  it('resolves product base units when the invoice line does not provide one', () => {
    component.onVisibleChange(false);
    returnApi.create.mockClear();
    productApi.getById.mockClear();

    component.onVisibleChange(true);

    expect(productApi.getById).toHaveBeenCalledWith('product-1');
    expect(component.returnLines()[0].baseUnit).toBe('UNIT');
  });

  it('requires a destination warehouse for automatic returns', () => {
    component.selectedReturnType.set(ReturnType.AUTOMATIC);
    component.reason.set('Producto defectuoso');
    component.returnLines.set([formLine('invoice-line-1', 'product-1', 2)]);

    expect(component.canSubmit()).toBe(false);
  });
});

function createInvoice(lines?: Partial<InvoiceLineDetail>[]): InvoiceDetails {
  return {
    id: 'invoice-1',
    invoiceNumber: 'INV-2026-04325',
    customerId: 'customer-1',
    customerName: 'Cliente',
    customerRif: 'J-12345678-9',
    lines: (lines ?? [{ id: 'invoice-line-1', productId: 'product-1' }]).map((line) => ({
      id: line.id ?? 'invoice-line-1',
      productId: line.productId ?? 'product-1',
      productName: line.productName ?? 'Producto',
      productCode: line.productCode ?? 'P001',
      quantity: line.quantity ?? 1,
      unitPrice: line.unitPrice ?? 10,
      lineTotal: line.lineTotal ?? 10,
      baseUnit: line.baseUnit,
      warehouseAllocations: line.warehouseAllocations ?? [],
      returnedQuantity: line.returnedQuantity ?? 0,
    })),
  } as InvoiceDetails;
}

function formLine(invoiceLineId: string, productId: string, quantity: number) {
  return {
    invoiceLineId,
    productId,
    productName: 'Producto',
    quantity,
    warehouseId: quantity > 0 ? 'warehouse-1' : '',
    unitPrice: 10,
    warehouseAllocations: quantity > 0 ? [{ warehouseId: 'warehouse-1', allocated: quantity }] : [],
  };
}
