import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { NO_ERRORS_SCHEMA, signal } from '@angular/core';
import { of } from 'rxjs';
import { ProductMinimumStockSectionComponent } from '@features/catalog/products/components/product-minimum-stock-section/product-minimum-stock-section.component';
import { ProductApplicationService } from '@features/catalog/products/services/application/product-application.service';
import { WarehouseApplicationService } from '@features/inventory/warehouses/services/application/warehouse-application.service';

describe('ProductMinimumStockSectionComponent', () => {
  let fixture: ComponentFixture<ProductMinimumStockSectionComponent>;
  let component: ProductMinimumStockSectionComponent;
  let mockWarehouseService: {
    loadSimpleWarehouses: ReturnType<typeof vi.fn>;
    addEntry: ReturnType<typeof vi.fn>;
  };
  let mockProductService: {
    getStock: ReturnType<typeof vi.fn>;
    updateMinimumStocks: ReturnType<typeof vi.fn>;
  };

  const warehouses = [
    { id: 'wh-1', name: 'Main warehouse' },
    { id: 'wh-2', name: 'Reserve warehouse' },
  ];

  const pendingRows = [
    { warehouseId: 'wh-1', minimumStock: 22, quantity: 8 },
    { warehouseId: 'wh-2', minimumStock: 0, quantity: 0 },
  ];

  function configureTestBed(): void {
    mockWarehouseService = {
      loadSimpleWarehouses: vi.fn().mockReturnValue(of(warehouses)),
      addEntry: vi.fn().mockReturnValue(of(undefined)),
    };

    mockProductService = {
      getStock: vi.fn().mockReturnValue(
        of([
          {
            warehouseId: 'wh-1',
            warehouseName: 'Main warehouse',
            quantity: 40,
            minimumStock: 5,
            lastMovementAt: null,
          },
        ]),
      ),
      updateMinimumStocks: vi.fn().mockReturnValue(of(undefined)),
    };

    TestBed.configureTestingModule({
      imports: [ProductMinimumStockSectionComponent],
      providers: [
        { provide: WarehouseApplicationService, useValue: mockWarehouseService },
        {
          provide: ProductApplicationService,
          useValue: {
            ...mockProductService,
            loading: signal(false),
            products: signal([]),
            simpleProducts: signal([]),
            currentProduct: signal(null),
            error: signal(null),
            totalElements: signal(0),
          },
        },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    });

    TestBed.compileComponents();
  }

  function createComponent(mode: 'create' | 'edit', productId: string | null): void {
    fixture = TestBed.createComponent(ProductMinimumStockSectionComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('mode', mode);
    fixture.componentRef.setInput('productId', productId);
    fixture.componentRef.setInput('initialRows', pendingRows);
    fixture.detectChanges();
  }

  beforeEach(() => {
    TestBed.resetTestingModule();
    configureTestBed();
  });

  it('should create', () => {
    createComponent('create', null);
    expect(component).toBeTruthy();
  });

  it('restores pending initial stock and minimum stock when creating', () => {
    createComponent('create', null);

    const rows = component.stock();
    expect(rows.find((row) => row.warehouseId === 'wh-1')).toMatchObject({
      minimumStock: 22,
      quantity: 8,
    });
    expect(rows.find((row) => row.warehouseId === 'wh-2')).toMatchObject({
      minimumStock: 0,
      quantity: 0,
    });
  });

  it('emits restored pending values after loading warehouses', () => {
    const emitted: { warehouseId: string; minimumStock: number; quantity: number }[][] = [];
    fixture = TestBed.createComponent(ProductMinimumStockSectionComponent);
    component = fixture.componentInstance;
    component.minimumsChange.subscribe((rows) => emitted.push(rows));
    fixture.componentRef.setInput('mode', 'create');
    fixture.componentRef.setInput('initialRows', pendingRows);
    fixture.detectChanges();

    expect(emitted[0]).toEqual(pendingRows);
  });

  it('restores pending minimum stock but keeps server quantity when editing', () => {
    createComponent('edit', 'prod-1');

    const rows = component.stock();
    expect(rows.find((row) => row.warehouseId === 'wh-1')).toMatchObject({
      minimumStock: 22,
      quantity: 40,
    });
  });

  it('keeps server minimum stock when there is no pending row', () => {
    fixture = TestBed.createComponent(ProductMinimumStockSectionComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('mode', 'edit');
    fixture.componentRef.setInput('productId', 'prod-1');
    fixture.componentRef.setInput('initialRows', []);
    fixture.detectChanges();

    expect(component.stock().find((row) => row.warehouseId === 'wh-1')).toMatchObject({
      minimumStock: 5,
      quantity: 40,
    });
  });

  it('updates the stored row and emits when the minimum changes', () => {
    let emitted: { warehouseId: string; minimumStock: number; quantity: number }[] = [];
    createComponent('create', null);
    component.minimumsChange.subscribe((rows) => (emitted = rows));

    const row = component.stock()[0];
    component.updateMinimum(row, 15);

    expect(row.minimumStock).toBe(15);
    expect(emitted.find((item) => item.warehouseId === row.warehouseId)?.minimumStock).toBe(15);
  });

  it('updates the stored row and emits when the initial quantity changes', () => {
    let emitted: { warehouseId: string; minimumStock: number; quantity: number }[] = [];
    createComponent('create', null);
    component.minimumsChange.subscribe((rows) => (emitted = rows));

    const row = component.stock()[0];
    component.updateQuantity(row, 12);

    expect(row.quantity).toBe(12);
    expect(emitted.find((item) => item.warehouseId === row.warehouseId)?.quantity).toBe(12);
  });

  it('detects rows at minimum stock', () => {
    createComponent('create', null);
    const row = component.stock()[0];
    row.minimumStock = 10;
    row.quantity = 10;

    expect(component.isAtMinimum(row)).toBe(true);
  });
});
