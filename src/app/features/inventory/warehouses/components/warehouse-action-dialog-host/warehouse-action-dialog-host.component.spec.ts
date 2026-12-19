import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { signal } from '@angular/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CompanyUnitsService } from '@core/units/company-units.service';
import { companyUnitsMock } from '@core/units/testing/company-units.mock';
import { of } from 'rxjs';
import { MessageService } from 'primeng/api';
import { ProductApplicationService } from '@features/catalog/products/services/application/product-application.service';
import { WarehouseApplicationService } from '@features/inventory/warehouses/services/application/warehouse-application.service';
import { WarehouseStockOperationDialogComponent } from '@features/inventory/warehouses/components/warehouse-stock-operation-dialog/warehouse-stock-operation-dialog.component';
import { WarehouseActionDialogService } from '@core/layouts/services/warehouse-action-dialog.service';
import { WarehouseActionDialogHostComponent } from '@features/inventory/warehouses/components/warehouse-action-dialog-host/warehouse-action-dialog-host.component';
import { WarehouseStockAdjustmentDialogComponent } from '@features/inventory/warehouses/components/warehouse-stock-adjustment-dialog/warehouse-stock-adjustment-dialog.component';
import { WarehouseStockTransferDialogComponent } from '@features/inventory/warehouses/components/warehouse-stock-transfer-dialog/warehouse-stock-transfer-dialog.component';
import { RecordSelectionService } from '@core/layouts/services/record-selection.service';
import { WarehouseStockProductLookupService } from '@features/inventory/warehouses/services/application/warehouse-stock-product-lookup.service';

describe('WarehouseActionDialogHostComponent', () => {
  let fixture: ComponentFixture<WarehouseActionDialogHostComponent>;
  let component: WarehouseActionDialogHostComponent;
  let actions: WarehouseActionDialogService;

  beforeEach(async () => {
    TestBed.resetTestingModule();

    await TestBed.configureTestingModule({
      imports: [WarehouseActionDialogHostComponent],
      providers: [
        { provide: MessageService, useValue: { add: vi.fn() } },
        {
          provide: WarehouseApplicationService,
          useValue: {
            getStock: vi.fn(() => of([])),
            loadSimpleWarehouses: vi.fn(() => of([])),
            addEntry: vi.fn(() => of(undefined)),
            addExit: vi.fn(() => of(undefined)),
            adjustStock: vi.fn(() => of(undefined)),
            transferStock: vi.fn(() => of(undefined)),
          },
        },
        {
          provide: ProductApplicationService,
          useValue: {
            simpleProducts: signal([]),
            loadSimpleProducts: vi.fn(() => of([])),
          },
        },
        { provide: CompanyUnitsService, useValue: companyUnitsMock() },
        { provide: RecordSelectionService, useValue: { open: vi.fn() } },
        {
          provide: WarehouseStockProductLookupService,
          useValue: {
            catalogLoader: vi.fn(() => () => of({ items: [], total: 0 })),
            stockLoader: vi.fn(() => () => of({ items: [], total: 0 })),
            warehouseLoader: vi.fn(() => () => of({ items: [], total: 0 })),
          },
        },
      ],
    })
      .overrideComponent(WarehouseStockOperationDialogComponent, { set: { template: '' } })
      .overrideComponent(WarehouseStockAdjustmentDialogComponent, { set: { template: '' } })
      .overrideComponent(WarehouseStockTransferDialogComponent, { set: { template: '' } })
      .compileComponents();

    fixture = TestBed.createComponent(WarehouseActionDialogHostComponent);
    component = fixture.componentInstance;
    actions = TestBed.inject(WarehouseActionDialogService);
    fixture.detectChanges();
  });

  it('starts without a rendered dialog', () => {
    expect(component.visible()).toBe(false);
    expect(component.warehouseId()).toBe('');
    expect(component.warehouseName()).toBe('');
    expect(component.operation()).toBe('entry');
    expect(
      fixture.debugElement.query(By.directive(WarehouseStockOperationDialogComponent)),
    ).toBeNull();
  });

  it('renders the stock operation dialog for the requested warehouse', () => {
    actions.open({ warehouseId: 'warehouse-1', warehouseName: 'Central', operation: 'entry' });
    fixture.detectChanges();

    expect(component.warehouseId()).toBe('warehouse-1');
    expect(component.warehouseName()).toBe('Central');
    expect(component.operation()).toBe('entry');
    expect(component.visible()).toBe(true);

    const dialog = fixture.debugElement.query(By.directive(WarehouseStockOperationDialogComponent));
    expect(dialog).not.toBeNull();
    expect(dialog.componentInstance.warehouseId()).toBe('warehouse-1');
    expect(dialog.componentInstance.warehouseName()).toBe('Central');
    expect(dialog.componentInstance.operation()).toBe('entry');
    expect(dialog.componentInstance.visible()).toBe(true);
  });

  it('keeps the requested exit operation', () => {
    actions.open({ warehouseId: 'warehouse-2', warehouseName: 'Norte', operation: 'exit' });
    fixture.detectChanges();

    expect(component.operation()).toBe('exit');
    expect(component.warehouseName()).toBe('Norte');
  });

  it('renders the adjustment dialog for adjustment operations', () => {
    actions.open({
      warehouseId: 'warehouse-3',
      warehouseName: 'Sur',
      operation: 'adjustment',
    });
    fixture.detectChanges();

    expect(component.operation()).toBe('adjustment');
    expect(
      fixture.debugElement.query(By.directive(WarehouseStockAdjustmentDialogComponent)),
    ).not.toBeNull();
  });

  it('renders the transfer dialog for transfer operations', () => {
    actions.open({ warehouseId: 'warehouse-4', warehouseName: 'Este', operation: 'transfer' });
    fixture.detectChanges();

    expect(component.operation()).toBe('transfer');
    expect(
      fixture.debugElement.query(By.directive(WarehouseStockTransferDialogComponent)),
    ).not.toBeNull();
  });

  it('resets every signal and closes the request when the dialog hides', () => {
    actions.open({ warehouseId: 'warehouse-1', warehouseName: 'Central', operation: 'exit' });
    fixture.detectChanges();

    component.onVisibleChange(false);
    fixture.detectChanges();

    expect(component.visible()).toBe(false);
    expect(component.warehouseId()).toBe('');
    expect(component.warehouseName()).toBe('');
    expect(component.operation()).toBe('entry');
    expect(actions.request()).toBeNull();
    expect(
      fixture.debugElement.query(By.directive(WarehouseStockOperationDialogComponent)),
    ).toBeNull();
  });
});
