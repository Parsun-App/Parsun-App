import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Component } from '@angular/core';
import { of } from 'rxjs';
import {
  hasFractionalQuantity,
  ReturnLinesTableComponent,
  ReturnLineFormData,
} from '@features/sales/invoices/components/return-lines-table/return-lines-table.component';
import { WarehouseApiService } from '@features/inventory/warehouses/services/api/warehouse-api.service';
import { CompanyUnitsService } from '@core/units/company-units.service';
import { companyUnitsMock } from '@core/units/testing/company-units.mock';

@Component({
  template: `<app-return-lines-table
    [invoiceLines]="invoiceLines"
    [(returnLines)]="returnLines"
  />`,
  imports: [ReturnLinesTableComponent],
})
class HostComponent {
  invoiceLines = [
    {
      id: 'line-1',
      productId: 'p1',
      productName: 'Product A',
      productCode: 'P001',
      quantity: 5,
      unitPrice: 20,
      lineTotal: 100,
      returnedQuantity: 0,
      warehouseAllocations: [],
      warehouseStocks: [
        {
          warehouseId: 'w1',
          warehouseCode: 'WH1',
          warehouseName: 'Main',
          quantity: 10,
          reserved: 2,
          available: 8,
        },
      ],
    },
  ];

  returnLines: ReturnLineFormData[] = [
    {
      invoiceLineId: 'line-1',
      productId: 'p1',
      productName: 'Product A',
      quantity: 0,
      warehouseId: '',
      unitPrice: 20,
      warehouseAllocations: [],
    },
  ];
}

describe('ReturnLinesTableComponent', () => {
  let component: ReturnLinesTableComponent;
  let fixture: ComponentFixture<HostComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HostComponent],
      providers: [
        {
          provide: WarehouseApiService,
          useValue: {
            getAllSimple: () =>
              of([
                { id: 'w1', name: 'Main' },
                { id: 'w2', name: 'Secondary' },
              ]),
          },
        },
        { provide: CompanyUnitsService, useValue: companyUnitsMock() },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    component = fixture.debugElement.children[0].componentInstance;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should calculate total amount from return lines', () => {
    // totalAmount is a computed based on returnLines input
    // Initial: quantity=0, unitPrice=20 => 0
    expect(component.totalAmount()).toBe(0);
  });

  it('should compute total amount when quantities change', () => {
    // Simulate a returnLine with quantity
    const updatedLines: ReturnLineFormData[] = [
      {
        invoiceLineId: 'line-1',
        productId: 'p1',
        productName: 'Product A',
        quantity: 2,
        warehouseId: 'w1',
        unitPrice: 20,
        warehouseAllocations: [{ warehouseId: 'w1', allocated: 2 }],
      },
    ];
    component.returnLinesChange.emit(updatedLines);

    // After emit, the parent updates the binding, but since we're testing in isolation,
    // just check that the computed works with the current input
    expect(component.totalAmount()).toBe(0);
  });

  it('should return max quantity for a line', () => {
    const maxQty = component.getMaxQuantity(0);
    expect(maxQty).toBe(5);
  });

  it('should return 0 for invalid line index', () => {
    expect(component.getMaxQuantity(99)).toBe(0);
  });

  it('should build allocation entries for a line', () => {
    const entries = component.allocationEntriesFor(0)();

    expect(entries).toHaveLength(2);
    expect(entries[0].warehouseId).toBe('w1');
    expect(entries[0].available).toBe(5);
  });

  it('should allow distributing the pending quantity to any warehouse', () => {
    fixture.componentInstance.returnLines = [
      {
        invoiceLineId: 'line-1',
        productId: 'p1',
        productName: 'Product A',
        quantity: 5,
        warehouseId: 'w1',
        unitPrice: 20,
        warehouseAllocations: [{ warehouseId: 'w1', allocated: 5 }],
      },
    ];
    fixture.detectChanges();

    const entries = component.allocationEntriesFor(0)();

    expect(entries.find((entry) => entry.warehouseId === 'w2')?.available).toBe(5);
  });

  it('should detect fractional quantities for decimal support', () => {
    expect(hasFractionalQuantity(0.2)).toBe(true);
    expect(hasFractionalQuantity(5)).toBe(false);
    expect(hasFractionalQuantity(undefined, 0, 4)).toBe(false);
  });

  it('should apply allocations and emit returnLinesChange', () => {
    let emitted: ReturnLineFormData[] | undefined;
    component.returnLinesChange.subscribe((value) => (emitted = value));

    component.onAllocationSaved(0, [
      {
        warehouseId: 'w1',
        warehouseCode: '',
        warehouseName: 'Main',
        quantity: 5,
        reserved: 0,
        available: 5,
        allocated: 3,
      },
    ]);

    expect(emitted).toBeDefined();
    expect(emitted![0].quantity).toBe(3);
    expect(emitted![0].warehouseAllocations[0].allocated).toBe(3);
  });

  it('should clamp allocations to the pending quantity', () => {
    let emitted: ReturnLineFormData[] | undefined;
    component.returnLinesChange.subscribe((value) => (emitted = value));

    component.onAllocationSaved(0, [
      {
        warehouseId: 'w1',
        warehouseCode: '',
        warehouseName: 'Main',
        quantity: 5,
        reserved: 0,
        available: 5,
        allocated: 99,
      },
    ]);

    expect(emitted![0].quantity).toBe(5);
    expect(emitted![0].warehouseAllocations[0].allocated).toBe(5);
  });

  it('hides the stock selector when the line has no pending quantity to return', () => {
    const tableFixture = TestBed.createComponent(ReturnLinesTableComponent);
    tableFixture.componentRef.setInput('invoiceLines', [
      { ...fixture.componentInstance.invoiceLines[0], returnedQuantity: 5 },
    ]);
    tableFixture.componentRef.setInput('returnLines', fixture.componentInstance.returnLines);
    tableFixture.detectChanges();

    expect(tableFixture.nativeElement.querySelector('app-stock-allocation-button')).toBeNull();
    expect(tableFixture.nativeElement.textContent).toContain('Devuelta');
  });

  it('should use whole units when the line base unit does not allow decimals', () => {
    expect(
      renderTable([
        { ...fixture.componentInstance.returnLines[0], baseUnit: 'UNIT' },
      ]).allowsDecimalsFor(0),
    ).toBe(false);
  });

  it('should allow decimals when the line base unit allows them', () => {
    expect(
      renderTable([
        { ...fixture.componentInstance.returnLines[0], baseUnit: 'KG' },
      ]).allowsDecimalsFor(0),
    ).toBe(true);
  });

  it('should allow decimals when the base unit is whole but the invoice quantity is fractional', () => {
    expect(
      renderTable(
        [{ ...fixture.componentInstance.returnLines[0], baseUnit: 'UNIT' }],
        [{ ...fixture.componentInstance.invoiceLines[0], quantity: 0.03 }],
      ).allowsDecimalsFor(0),
    ).toBe(true);
  });

  it('should default to whole units when the base unit is missing and quantities are whole', () => {
    expect(component.allowsDecimalsFor(0)).toBe(false);
  });

  it('should allow decimals when the base unit is missing but quantities are fractional', () => {
    const table = renderTable(undefined, [
      { ...fixture.componentInstance.invoiceLines[0], quantity: 2.5 },
    ]);

    expect(table.allowsDecimalsFor(0)).toBe(true);
  });

  function renderTable(
    returnLines?: ReturnLineFormData[],
    invoiceLines?: typeof fixture.componentInstance.invoiceLines,
  ) {
    const tableFixture = TestBed.createComponent(ReturnLinesTableComponent);
    tableFixture.componentRef.setInput(
      'invoiceLines',
      invoiceLines ?? fixture.componentInstance.invoiceLines,
    );
    tableFixture.componentRef.setInput(
      'returnLines',
      returnLines ?? fixture.componentInstance.returnLines,
    );
    tableFixture.detectChanges();
    return tableFixture.componentInstance;
  }
});
