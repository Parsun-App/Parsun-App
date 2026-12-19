import { provideRouter } from '@angular/router';
import { AuthorizationService } from '@features/platform/auth/authorization/services/authorization.service';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MessageService } from 'primeng/api';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RecordSelectionService } from '@core/layouts/services/record-selection.service';
import { LookupItem } from '@core/layouts/models/lookup-definition.model';
import { ProductPickerItem } from '@shared/components/product-picker-dialog/product-picker.models';
import { WarehouseStockAdjustmentDialogComponent } from '@features/inventory/warehouses/components/warehouse-stock-adjustment-dialog/warehouse-stock-adjustment-dialog.component';
import { WarehouseApplicationService } from '@features/inventory/warehouses/services/application/warehouse-application.service';
import { WarehouseStockProductLookupService } from '@features/inventory/warehouses/services/application/warehouse-stock-product-lookup.service';

function lookupItem(id: string, name: string, totalStock = 10): LookupItem {
  const product: ProductPickerItem = {
    id,
    code: id.toUpperCase(),
    name,
    categoryName: '',
    active: true,
    price: 10,
    totalStock,
    stockItems: [],
  };
  return { id, label: name, description: product.code, data: product };
}

describe('WarehouseStockAdjustmentDialogComponent', () => {
  let fixture: ComponentFixture<WarehouseStockAdjustmentDialogComponent>;
  let component: WarehouseStockAdjustmentDialogComponent;
  const warehouseService = {
    getStock: vi.fn().mockReturnValue(
      of([
        { productId: 'p1', productName: 'Motor', composite: false, quantity: 10 },
        { productId: 'p2', productName: 'Cable', composite: false, quantity: 5 },
      ]),
    ),
    adjustStock: vi.fn().mockReturnValue(of(undefined)),
  };
  const selection = { open: vi.fn() };
  const lookup = {
    stockLoader: vi.fn(() => () => of({ items: [], total: 0 })),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      imports: [WarehouseStockAdjustmentDialogComponent],
      providers: [
        provideRouter([]),
        { provide: AuthorizationService, useValue: { can: () => true } },
        { provide: WarehouseApplicationService, useValue: warehouseService },
        { provide: RecordSelectionService, useValue: selection },
        { provide: WarehouseStockProductLookupService, useValue: lookup },
        MessageService,
      ],
    });
    fixture = TestBed.createComponent(WarehouseStockAdjustmentDialogComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('warehouseId', 'wh-1');
    fixture.componentRef.setInput('warehouseName', 'Central');
  });

  it('loads warehouse stock when opened', () => {
    fixture.componentRef.setInput('visible', true);
    fixture.detectChanges();

    expect(warehouseService.getStock).toHaveBeenCalledWith('wh-1');
    expect(component.stock()).toHaveLength(2);
    expect(component.lines.length).toBe(0);
  });

  it('opens the product lookup for multiple products', () => {
    fixture.componentRef.setInput('visible', true);
    fixture.detectChanges();

    component.openProductPicker(0);

    expect(lookup.stockLoader).toHaveBeenCalledWith('wh-1');
    expect(selection.open).toHaveBeenCalledWith(
      '/catalog/products',
      expect.objectContaining({
        multiple: true,
        selectedLabel: 'shared.selectedProducts',
      }),
    );
  });

  it('adds multiple selected products as separate lines', () => {
    fixture.componentRef.setInput('visible', true);
    fixture.detectChanges();

    component.onProductsPicked([lookupItem('p1', 'Motor'), lookupItem('p2', 'Cable')]);

    expect(component.lines.length).toBe(2);
    expect(component.lines.at(0).get('productId')?.value).toBe('p1');
    expect(component.lines.at(1).get('productId')?.value).toBe('p2');
    expect(component.productLabel('p2')).toBe('Cable');
  });

  it('submits multiple signed adjustments through the warehouse service', () => {
    fixture.componentRef.setInput('visible', true);
    fixture.detectChanges();
    component.onProductsPicked([lookupItem('p1', 'Motor'), lookupItem('p2', 'Cable')]);
    component.lines.at(0).patchValue({ direction: 'add', quantity: 2 });
    component.lines.at(1).patchValue({ direction: 'remove', quantity: 3 });
    component.form.controls.notes.setValue(' Conteo físico ');

    component.submit();

    expect(warehouseService.adjustStock).toHaveBeenCalledWith('wh-1', {
      items: [
        { productId: 'p1', adjustment: 2 },
        { productId: 'p2', adjustment: -3 },
      ],
      notes: 'Conteo físico',
    });
  });

  it('blocks removing more than the current stock', () => {
    fixture.componentRef.setInput('visible', true);
    fixture.detectChanges();
    component.onProductsPicked([lookupItem('p1', 'Motor')]);
    component.lines.at(0).patchValue({ direction: 'remove', quantity: 11 });

    expect(component.exceedsStock(0)).toBe(true);
    expect(component.hasExceededStock()).toBe(true);
    component.submit();

    expect(warehouseService.adjustStock).not.toHaveBeenCalled();
  });

  it('does not submit when the form is invalid', () => {
    fixture.componentRef.setInput('visible', true);
    fixture.detectChanges();

    component.submit();

    expect(warehouseService.adjustStock).not.toHaveBeenCalled();
  });

  it('allows adding a product without previous stock', () => {
    fixture.componentRef.setInput('visible', true);
    fixture.detectChanges();
    component.onProductsPicked([lookupItem('p3', 'Nuevo', 0)]);
    component.lines.at(0).patchValue({ direction: 'add', quantity: 4 });
    component.form.controls.notes.setValue('Alta inicial');

    expect(component.currentStock('p3')).toBe(0);
    expect(component.resultingStock(0)).toBe(4);
    component.submit();

    expect(warehouseService.adjustStock).toHaveBeenCalledWith('wh-1', {
      items: [{ productId: 'p3', adjustment: 4 }],
      notes: 'Alta inicial',
    });
  });

  it('requires notes before submitting an adjustment', () => {
    fixture.componentRef.setInput('visible', true);
    fixture.detectChanges();
    component.onProductsPicked([lookupItem('p1', 'Motor')]);
    component.lines.at(0).patchValue({ direction: 'add', quantity: 2 });
    component.form.controls.notes.setValue('   ');

    component.submit();

    expect(warehouseService.adjustStock).not.toHaveBeenCalled();
  });

  it('opens the product lookup for the empty line when adding a product', () => {
    fixture.componentRef.setInput('visible', true);
    fixture.detectChanges();

    component.addProduct();

    expect(component.lines.length).toBe(0);
    expect(selection.open).toHaveBeenCalledWith(
      '/catalog/products',
      expect.objectContaining({ multiple: true }),
    );
  });
});
